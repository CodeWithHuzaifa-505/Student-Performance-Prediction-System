"""Reproducible, research-only grade regression on UCI Student Performance."""
from __future__ import annotations
import argparse
import hashlib
import io
import json
import urllib.request
import zipfile
from pathlib import Path
import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score
from sklearn.model_selection import GroupKFold, GridSearchCV, GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeRegressor

ROOT=Path(__file__).resolve().parent
URL="https://archive.ics.uci.edu/static/public/320/student+performance.zip"
SEED=42
EARLY=["traveltime","studytime","failures","schoolsup","famsup","paid","activities","higher","internet","nursery"]
SCENARIOS={"early":EARLY,"late":EARLY+["G1","G2"]}
CAT=["schoolsup","famsup","paid","activities","higher","internet","nursery"]

FILES={"Math":"student-mat.csv","Portuguese":"student-por.csv"}
# Columns that identify the same student across both courses (from UCI's student-merge.R).
ID=["school","sex","age","address","famsize","Pstatus","Medu","Fedu","Mjob","Fjob","reason","nursery","internet"]

def load_data(folder: Path=ROOT) -> pd.DataFrame:
    """Both licensed UCI course files (downloaded if missing); never use synthetic data."""
    folder=Path(folder)
    if not all((folder/f).exists() for f in FILES.values()):
        with urllib.request.urlopen(URL,timeout=60) as response:
            blob=response.read()
        with zipfile.ZipFile(io.BytesIO(blob)) as outer:
            with zipfile.ZipFile(io.BytesIO(outer.read("student.zip"))) as inner:
                for f in FILES.values():
                    (folder/f).write_bytes(inner.read(f))
    df=pd.concat([pd.read_csv(folder/f,sep=";").assign(course=c) for c,f in FILES.items()],ignore_index=True)
    required=set(SCENARIOS["late"]+["G3"]+ID)
    if not required.issubset(df.columns) or df.shape!=(1044,34):
        raise ValueError("Expected the 395 Math and 649 Portuguese UCI course records.")
    if df.G3.isna().any() or not df.G3.between(0,20).all() or df.duplicated().any():
        raise ValueError("Unexpected target values or duplicate rows.")
    return df

def student_groups(df):
    """One group per student, so nobody is in both training and testing."""
    return df.groupby(ID).ngroup()

def make_pipeline(features, estimator):
    numeric=[c for c in features if c not in CAT]
    categorical=[c for c in features if c in CAT]
    pre=ColumnTransformer([
        ("num", Pipeline([("impute",SimpleImputer(strategy="median")),("scale",StandardScaler())]),numeric),
        ("cat", Pipeline([("impute",SimpleImputer(strategy="most_frequent")),("onehot",OneHotEncoder(handle_unknown="ignore",sparse_output=False))]),categorical)
    ])
    return Pipeline([("preprocess",pre),("model",estimator)])

def candidates():
    return [
        ("Dummy median",DummyRegressor(strategy="median"),{}),
        ("Linear regression",LinearRegression(),{}),
        ("Ridge",Ridge(),{"model__alpha":[.1,1,10,100]}),
        ("Decision tree",DecisionTreeRegressor(random_state=SEED),{"model__max_depth":[2,4,6],"model__min_samples_leaf":[5,15]}),
        ("Random forest",RandomForestRegressor(n_estimators=180,random_state=SEED,n_jobs=1),{"model__max_depth":[4,8,None],"model__min_samples_leaf":[2,5,10],"model__max_features":[.7,1.0]}),
        ("Gradient boosting",GradientBoostingRegressor(random_state=SEED),{"model__n_estimators":[80,160],"model__learning_rate":[.03,.1],"model__max_depth":[1,2,3]})
    ]

def metrics(y,p):
    p=np.clip(p,0,20)
    return {"mae":float(mean_absolute_error(y,p)),"rmse":float(root_mean_squared_error(y,p)),"r2":float(r2_score(y,p))}

def bootstrap_mae(y,p,seed=SEED):
    errors=np.abs(np.asarray(y)-np.asarray(p))
    rng=np.random.default_rng(seed)
    draws=errors[rng.integers(0,len(errors),size=(2000,len(errors)))].mean(axis=1)
    return [float(x) for x in np.percentile(draws,[2.5,97.5])]

def run(data_dir=ROOT,out=ROOT, jobs=2):
    df=load_data(data_dir)
    groups=student_groups(df)
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    train_idx,test_idx=next(GroupShuffleSplit(n_splits=1,test_size=.2,random_state=SEED).split(df,groups=groups))
    train,test=df.iloc[train_idx],df.iloc[test_idx]
    cv=GroupKFold(n_splits=5,shuffle=True,random_state=SEED)
    result={"dataset":{"source":URL,"doi":"10.24432/C5TG7T","rows":len(df),"columns":33,"courses":df.course.value_counts().to_dict(),"students":int(groups.nunique()),"missing_values":int(df.isna().sum().sum()),"sha256":hashlib.sha256(b"".join((Path(data_dir)/f).read_bytes() for f in FILES.values())).hexdigest(),"train_rows":len(train),"test_rows":len(test),"target":"G3 (0–20)","seed":SEED,"sklearn":sklearn.__version__},"scenarios":{}}
    predictions={}
    for scenario,features in SCENARIOS.items():
        X,y=train[features],train.G3
        rows=[];fitted={}
        for name,estimator,grid in candidates():
            # Only the TRAIN partition is passed into CV or preprocessing.
            search=GridSearchCV(make_pipeline(features,estimator),grid,scoring="neg_mean_absolute_error",cv=cv,n_jobs=jobs,refit=True,error_score="raise")
            search.fit(X,y,groups=groups.iloc[train_idx])
            row={"model":name,"cv_mae":float(-search.best_score_),"cv_mae_sd":float(search.cv_results_["std_test_score"][search.best_index_]),"params":search.best_params_}
            rows.append(row);fitted[name]=search.best_estimator_
        rows.sort(key=lambda r:r["cv_mae"])
        winner=rows[0]["model"]; pipeline=fitted[winner]
        pred=np.clip(pipeline.predict(test[features]),0,20)
        baseline=np.clip(fitted["Dummy median"].predict(test[features]),0,20)
        importance=permutation_importance(pipeline,test[features],test.G3,n_repeats=15,random_state=SEED,scoring="neg_mean_absolute_error",n_jobs=jobs)
        ordered=sorted(zip(features,importance.importances_mean,importance.importances_std),key=lambda v:v[1],reverse=True)
        result["scenarios"][scenario]={"features":features,"cv":rows,"selected_model":winner,"test":metrics(test.G3,pred),"baseline_test":metrics(test.G3,baseline),"mae_ci95":bootstrap_mae(test.G3,pred),"permutation_importance":[{"feature":k,"mean":float(m),"sd":float(s)} for k,m,s in ordered]}
        predictions[scenario]=pred
        joblib.dump({"pipeline":pipeline,"features":features,"scenario":scenario},out/f"model-{scenario}.joblib",compress=3)
        print(scenario,winner,result["scenarios"][scenario]["test"],flush=True)
    (out/"results.json").write_text(json.dumps(result,indent=2)+"\n")
    plot(df,train,test,predictions,result,out/"evaluation.png")
    return result

def plot(df,train,test,predictions,result,path):
    plt.rcParams.update({"font.size":10,"axes.spines.top":False,"axes.spines.right":False})
    fig,axs=plt.subplots(2,2,figsize=(12,8),layout="constrained")
    axs[0,0].hist(train.G3,bins=np.arange(-.5,21.5),color="#2f6682",edgecolor="white")
    axs[0,0].set(title=f"Training grades (n={len(train)})",xlabel="Final grade G3 (0–20)",ylabel="Students")
    names=[r["model"] for r in result["scenarios"]["early"]["cv"]]
    y=np.arange(len(names))
    for j,(scenario,color) in enumerate([("early","#b67d37"),("late","#285f83")]):
        rows={r["model"]:r for r in result["scenarios"][scenario]["cv"]}
        axs[0,1].barh(y+(j-.5)*.34,[rows[n]["cv_mae"] for n in names],height=.33,color=color,label=scenario)
    axs[0,1].set(yticks=y,yticklabels=names,xlabel="Mean CV MAE (lower is better)",title="Five-fold training validation");axs[0,1].invert_yaxis();axs[0,1].legend(frameon=False)
    for ax,scenario,color in [(axs[1,0],"early","#b67d37"),(axs[1,1],"late","#285f83")]:
        ax.scatter(test.G3,predictions[scenario],s=24,color=color,alpha=.65,edgecolor="none")
        ax.plot([0,20],[0,20],"--",color="#888",lw=1)
        m=result["scenarios"][scenario]["test"]
        ax.set(xlim=(-.5,20.5),ylim=(-.5,20.5),xlabel="Observed grade",ylabel="Predicted grade",title=f"{scenario.title()} held-out predictions | MAE {m['mae']:.2f}, R² {m['r2']:.3f}")
    fig.suptitle("Student performance regression — UCI Math and Portuguese courses",fontsize=16,fontweight="bold")
    fig.savefig(path,dpi=160);plt.close(fig)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data",type=Path,default=ROOT,help="folder with the two course CSV files")
    parser.add_argument("--out",type=Path,default=ROOT)
    parser.add_argument("--jobs",type=int,default=2)
    args=parser.parse_args();run(args.data,args.out,args.jobs)
if __name__=="__main__":main()
