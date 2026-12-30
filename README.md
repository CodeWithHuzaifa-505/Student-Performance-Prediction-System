# Student Performance Prediction System

An exploratory computer science / machine learning research project comparing **early** and **late** prediction of final grades. The objective is to understand the trade-off between prediction timing and model performance, not to make decisions about individual students.

## Research question

How much does access to first- and second-period grades improve prediction of final Math and Portuguese course grades (G3, 0–20)?

## Dataset

UCI Student Performance, Math (395) and Portuguese-language (649) courses: 1,044 course records from about 662 students, 33 attributes, no missing fields in the downloaded files. The complete dataset is downloaded directly from the official source by the training script and is not redistributed in this repository.

Cortez, P. (2008). *Student Performance* [Dataset]. UCI Machine Learning Repository. https://doi.org/10.24432/C5TG7T. Licensed CC BY 4.0. [Dataset documentation](https://archive.ics.uci.edu/dataset/320/student+performance).

## Methods

- Identical 80/20 split by student for both scenarios (834 training, 210 held-out records; seed 42), so no student appears on both sides.
- Early: study time, previous failures, commute time, support and activity indicators, aspiration, internet and nursery attendance. No G1/G2, final grade, or absences.
- Late: early features plus G1 and G2, only appropriate after those grades are observed.
- Median imputation, scaling and one-hot encoding inside scikit-learn pipelines.
- Six candidates: median baseline, linear regression, ridge regression, decision tree, random forest and gradient boosting.
- Five-fold training-only cross-validation and grid search; select the lowest validation MAE. Held-out predictions are clipped to the valid 0–20 grade interval; CV scores and permutation importance use unclipped predictions.
- Held-out MAE, RMSE, R², bootstrap MAE intervals, and permutation importance.

## Actual experimental results

| Scenario | Selected model | CV MAE | Test MAE | Test RMSE | Test R² |
|---|---|---:|---:|---:|---:|
| Early | Ridge | 2.556 | 2.521 | 3.425 | 0.025 |
| Late | Gradient boosting | 0.959 | 0.968 | 1.501 | 0.813 |
| Median baseline | Dummy regressor | 2.883 | 2.624 | 3.511 | -0.025 |

The early model is barely better than the median baseline, so it should be read as a very rough estimate. The late model's error is much lower, but most predictive information comes from G2, which is unavailable at the start of a course. Approximate held-out bootstrap 95% MAE intervals: early 2.21–2.85, late 0.83–1.13.

An earlier run on the 649 Portuguese records alone scored better (early R² 0.170, late R² 0.838). The two runs use different test students, so they are not a like-for-like comparison.

![Evaluation plots](evaluation.png)

## Run locally / Google Colab

Python 3.12 was used for this run. Clone/download the repository, then run:

```bash
python -m pip install -r requirements.txt
python train.py
python -m unittest test_project
python predict.py --scenario early
python predict.py --scenario late
```

The training script downloads the official dataset and generates the trained models, metrics (results.json), and chart (evaluation.png). The prediction script defaults to a fictional example; use --input with a JSON file following the DEMO field schema for another fictional example. Only load model files from a trusted local training run. A Colab-compatible notebook is also included: upload/extract the project into your Colab runtime and open the notebook.

## Limitations and ethics

A small historical dataset from Portuguese schools is not representative of all students or institutions. Random-split evaluation does not establish temporal or cross-school generalization. Proxy variables can introduce inequity even without direct demographic or health inputs. Accuracy and fairness are not guaranteed; no external validation, subgroup fairness evaluation or causal conclusions were established. Earlier recorded features are assumed to be available at the chosen prediction time. Do not use this model for admissions, grading, rankings, surveillance or interventions affecting real students.

## Files

- train.py — dataset, pipelines, model tuning, metrics and visualization
- predict.py — validated synthetic inference demo
- Student_Performance_Prediction.ipynb — guided reproducible workflow
- test_project.py — automated checks
- results.json — measured results and feature importance
- evaluation.png — experimental visualizations
- requirements.txt — dependencies

## Web demo

**Live:** https://codewithhuzaifa-505.github.io/Student-Performance-Prediction-System/

The page in `docs/` runs both trained models in the browser. To rebuild it after training, run `python export_web.py`.
