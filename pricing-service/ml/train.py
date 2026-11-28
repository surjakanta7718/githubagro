"""Research-only residual modelling. Never installs a model into the live service."""
import argparse
import hashlib
import json
from pathlib import Path
from datetime import datetime, timezone
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, mean_pinball_loss
from .dataset import FEATURES, CATEGORIES, load_csv, chronological_split

def frame(rows):
    return pd.DataFrame(rows)
def x(df):
    return df[list(FEATURES+CATEGORIES)]
def y(df):
    return df.targetRate.to_numpy()-df.physicalRate.to_numpy()
def metrics(actual,pred):
    return {"mae":float(mean_absolute_error(actual,pred)), "rmse":float(np.sqrt(mean_squared_error(actual,pred))), "bias":float(np.mean(pred-actual))}
def train(path, out):
    rows=load_csv(path)
    a,b,c,d=map(frame,chronological_split(rows))
    transform=ColumnTransformer([("numeric",StandardScaler(),list(FEATURES)),("categorical",OneHotEncoder(handle_unknown="ignore",sparse_output=False),list(CATEGORIES))])
    hedonic=make_pipeline(transform,Ridge(alpha=10))
    hedonic.fit(x(a),y(a))
    # Separate later period for nonlinear residual learning; no in-sample stacked predictions.
    residual=CatBoostRegressor(iterations=200,depth=4,learning_rate=.05,verbose=False,random_seed=42,thread_count=2,allow_writing_files=False)
    residual.fit(x(b),y(b)-hedonic.predict(x(b)),cat_features=list(CATEGORIES))
    def central(df): return df.physicalRate.to_numpy()+hedonic.predict(x(df))+residual.predict(x(df))
    quantiles={}
    for q in (.1,.9):
        model=CatBoostRegressor(loss_function=f"Quantile:alpha={q}",iterations=150,depth=4,learning_rate=.05,verbose=False,random_seed=42,thread_count=2,allow_writing_files=False)
        model.fit(x(b),y(b)-hedonic.predict(x(b)),cat_features=list(CATEGORIES))
        quantiles[q]=model
    def interval(df):
        base=df.physicalRate.to_numpy()+hedonic.predict(x(df))
        l=base+quantiles[.1].predict(x(df))
        h=base+quantiles[.9].predict(x(df))
        return np.minimum(l,h),np.maximum(l,h)
    # Split conformal correction: empirical coverage target 80%; no guarantee under distribution shift.
    lo,hi=interval(c)
    errors=np.maximum.reduce([lo-c.targetRate.to_numpy(),c.targetRate.to_numpy()-hi,np.zeros(len(c))])
    k=min(len(c),int(np.ceil((len(c)+1)*.8)))
    correction=float(np.sort(errors)[k-1])
    lo,hi=interval(d);lo-=correction;hi+=correction
    actual=d.targetRate.to_numpy()
    baseline=metrics(actual,d.physicalRate.to_numpy())
    hmetrics=metrics(actual,d.physicalRate.to_numpy()+hedonic.predict(x(d)))
    hybrid=metrics(actual,central(d))
    groups={}
    for region,g in d.groupby("region"):
        groups[str(region)]={"n":len(g),**metrics(g.targetRate.to_numpy(),central(g))}
    manifest={"status":"research_only","target":"reviewed realized gross trade rate, not objective fair value",
        "createdAt":datetime.now(timezone.utc).isoformat(),"datasetSha256":hashlib.sha256(Path(path).read_bytes()).hexdigest(),
        "baselineVersion":"1.0.0","features":list(FEATURES),"categories":list(CATEGORIES),
        "counts":dict(zip(("hedonic","residual","calibration","test"),map(len,(a,b,c,d)))),
        "timeRanges":{name:{"from":df.quotedAt.min().isoformat(),"to":df.quotedAt.max().isoformat()} for name,df in zip(("hedonic","residual","calibration","test"),(a,b,c,d))},
        "baseline":baseline,"hedonic":hmetrics,"hybrid":hybrid,"interval":{"nominalCoverage":.8,"observedCoverage":float(np.mean((actual>=lo)&(actual<=hi))),"meanWidth":float(np.mean(hi-lo)),"lowerPinball":float(mean_pinball_loss(actual,lo,alpha=.1)),"upperPinball":float(mean_pinball_loss(actual,hi,alpha=.9)),"calibrationExpansion":correction},
        "regionMetrics":groups,"beatsBaselineMAE":hybrid["mae"]<baseline["mae"],"approvedForLivePricing":False,
        "warnings":["Historical settlements may reflect platform rules or bargaining inequities; independent external validation required.","Temporal split alone does not establish geographic generalization or fairness."]}
    out=Path(out);out.mkdir(parents=True,exist_ok=False)
    import joblib
    joblib.dump(hedonic,out/"hedonic.joblib")
    residual.save_model(str(out/"residual.cbm"))
    for q,m in quantiles.items():m.save_model(str(out/f"quantile_{q}.cbm"))
    (out/"manifest.json").write_text(json.dumps(manifest,indent=2,allow_nan=False),encoding="utf-8")
    return manifest

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--dataset",required=True);p.add_argument("--output",required=True)
    args=p.parse_args();print(json.dumps(train(args.dataset,args.output),indent=2))
