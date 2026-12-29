import json
import unittest
from train import ROOT, SCENARIOS, load_data
from predict import DEMO, validate, predict

class ProjectTests(unittest.TestCase):
    def test_dataset(self):
        self.assertEqual(load_data().shape, (649,33))
    def test_feature_leakage(self):
        self.assertFalse({"G1","G2","G3","absences"} & set(SCENARIOS["early"]))
        self.assertNotIn("G3", SCENARIOS["late"])
    def test_cv_and_split(self):
        result = json.loads((ROOT/"results.json").read_text())
        self.assertEqual(result["dataset"]["train_rows"], 519)
        self.assertEqual(result["dataset"]["test_rows"], 130)
        for scenario in result["scenarios"].values():
            self.assertEqual(len(scenario["cv"]), 6)
            self.assertEqual(scenario["selected_model"], min(scenario["cv"], key=lambda x:x["cv_mae"])["model"])
    def test_predictions(self):
        for scenario in SCENARIOS:
            self.assertTrue(0 <= predict(DEMO, scenario) <= 20)
    def test_validation(self):
        with self.assertRaises(ValueError):
            validate({**DEMO,"studytime":9}, "early")

if __name__ == "__main__":
    unittest.main()
