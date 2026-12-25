# NULLWALL — 10,000-Run Monte-Carlo Balance Report

- **Total Analytical Monte-Carlo Runs**: 10,000 (~833–834 runs per core across 12 Guardian Cores)
- **Benchmark Stage**: Stage 1 — 1-1 Ingress Gate (20 Waves, Armors: swarm_poly)
- **Simulation Runtime**: 7.51s (10,000 analytical runs) + 9.97s (24 live spatial `CombatEngine` runs @ `dt=0.033s`)
- **NaN / Crash Count**: **0** (10,000-run sim) | **0** (live `CombatEngine` audit)
- **Base Median Win Rate (8 Cores)**: **96.22%**
- **DLC 1 Median Win Rate (4 Cores)**: **98.44%**
- **Horizontal DLC Parity Delta**: **+2.22%** (Target: within ±8.0%) — **PASS**

## Per-Core 10,000-Run Monte-Carlo Summary

| Core | Pool | Runs | Win Rate | Median Wave | Mean Wave | Avg DPS | Avg Combos | NaN/Crash |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEGIS-01 (`aegis_01`) | Base | 834 | 99.6% | 20.0 | 19.98 | 18,761 | 0.68 | 0 |
| PYROCLAST-X (`pyroclast_x`) | Base | 834 | 89.4% | 20.0 | 19.55 | 17,918 | 0.67 | 0 |
| MONOLITH-1 (`monolith_1`) | Base | 834 | 73.5% | 20.0 | 18.93 | 16,761 | 0.00 | 0 |
| SINGULARITY-9 (`singularity_9`) | Base | 834 | 100.0% | 20.0 | 20.00 | 18,795 | 0.92 | 0 |
| BROKER-77 (`broker_77`) | Base | 833 | 100.0% | 20.0 | 20.00 | 18,795 | 0.57 | 0 |
| PRISM-ARC (`prism_arc`) | Base | 833 | 92.8% | 20.0 | 19.68 | 18,169 | 0.82 | 0 |
| SWARMHOST-7 (`swarmhost_7`) | Base | 833 | 99.9% | 20.0 | 19.99 | 18,783 | 0.69 | 0 |
| BASTION-ZERO (`bastion_zero`) | Base | 833 | 83.8% | 20.0 | 19.29 | 17,356 | 0.78 | 0 |
| GLACIER-0 (`glacier_0`) | DLC 1 | 833 | 100.0% | 20.0 | 20.00 | 18,795 | 0.90 | 0 |
| SHATTERPOINT (`shatterpoint`) | DLC 1 | 833 | 98.7% | 20.0 | 19.94 | 18,679 | 0.89 | 0 |
| PERMAFROST-V (`permafrost_v`) | DLC 1 | 833 | 89.9% | 20.0 | 19.52 | 17,851 | 0.88 | 0 |
| ABSOLUTE-ZERO (`absolute_zero`) | DLC 1 | 833 | 98.2% | 20.0 | 19.93 | 18,665 | 0.90 | 0 |

## Live Spatial `CombatEngine` Audit (dt = 0.033s, Stage 1-1)

| Core | Runs | Wins | Avg Wave | Avg DPS | NaN/Crash |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `aegis_01` | 2 | 2/2 | 20.0 | 20,154 | 0 |
| `pyroclast_x` | 2 | 2/2 | 20.0 | 22,799 | 0 |
| `monolith_1` | 2 | 0/2 | 9.5 | 3,453 | 0 |
| `singularity_9` | 2 | 2/2 | 20.0 | 19,741 | 0 |
| `broker_77` | 2 | 2/2 | 20.0 | 27,507 | 0 |
| `prism_arc` | 2 | 2/2 | 20.0 | 19,068 | 0 |
| `swarmhost_7` | 2 | 1/2 | 13.5 | 11,406 | 0 |
| `bastion_zero` | 2 | 1/2 | 17.0 | 12,490 | 0 |
| `glacier_0` | 2 | 2/2 | 20.0 | 20,752 | 0 |
| `shatterpoint` | 2 | 0/2 | 4.5 | 644 | 0 |
| `permafrost_v` | 2 | 1/2 | 13.0 | 9,496 | 0 |
| `absolute_zero` | 2 | 2/2 | 20.0 | 19,680 | 0 |

## Outlier & Balance Notes

- **MONOLITH-1** (`monolith_1`): 73.5% win rate (-24.9% vs overall median 98.4%).

## Raw JSON Summary

```json
{
  "totalRuns": 10000,
  "stageId": 1,
  "stageName": "1-1 Ingress Gate",
  "simElapsedSec": 7.51,
  "liveAuditElapsedSec": 9.97,
  "totalNanOrCrash": 0,
  "liveAuditCrashes": 0,
  "baseMedianWinRatePct": 96.22,
  "dlcMedianWinRatePct": 98.44,
  "horizontalParityDeltaPct": 2.22,
  "parityTargetPct": 8,
  "parityPassed": true,
  "stabilityPassed": true,
  "outliers": [
    {
      "coreId": "monolith_1",
      "coreName": "MONOLITH-1",
      "winRatePct": 73.5,
      "deltaFromMedianPct": -24.94
    }
  ],
  "cores": [
    {
      "coreId": "aegis_01",
      "coreName": "AEGIS-01",
      "pool": "Base",
      "runs": 834,
      "wins": 831,
      "winRatePct": 99.64028776978418,
      "medianWave": 20,
      "meanWave": 19.98201438848921,
      "avgDps": 18760.72011873739,
      "avgCombos": 0.6750599520383693,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "pyroclast_x",
      "coreName": "PYROCLAST-X",
      "pool": "Base",
      "runs": 834,
      "wins": 746,
      "winRatePct": 89.44844124700239,
      "medianWave": 20,
      "meanWave": 19.54916067146283,
      "avgDps": 17917.672655175447,
      "avgCombos": 0.6654676258992805,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "monolith_1",
      "coreName": "MONOLITH-1",
      "pool": "Base",
      "runs": 834,
      "wins": 613,
      "winRatePct": 73.50119904076739,
      "medianWave": 20,
      "meanWave": 18.93285371702638,
      "avgDps": 16760.87546500194,
      "avgCombos": 0,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "singularity_9",
      "coreName": "SINGULARITY-9",
      "pool": "Base",
      "runs": 834,
      "wins": 834,
      "winRatePct": 100,
      "medianWave": 20,
      "meanWave": 20,
      "avgDps": 18795.059741731828,
      "avgCombos": 0.920863309352518,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "broker_77",
      "coreName": "BROKER-77",
      "pool": "Base",
      "runs": 833,
      "wins": 833,
      "winRatePct": 100,
      "medianWave": 20,
      "meanWave": 20,
      "avgDps": 18795.059741731828,
      "avgCombos": 0.5738295318127251,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "prism_arc",
      "coreName": "PRISM-ARC",
      "pool": "Base",
      "runs": 833,
      "wins": 773,
      "winRatePct": 92.79711884753901,
      "medianWave": 20,
      "meanWave": 19.67827130852341,
      "avgDps": 18169.3344181463,
      "avgCombos": 0.8187274909963985,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "swarmhost_7",
      "coreName": "SWARMHOST-7",
      "pool": "Base",
      "runs": 833,
      "wins": 832,
      "winRatePct": 99.87995198079231,
      "medianWave": 20,
      "meanWave": 19.993997599039616,
      "avgDps": 18783.03067610519,
      "avgCombos": 0.6914765906362546,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "bastion_zero",
      "coreName": "BASTION-ZERO",
      "pool": "Base",
      "runs": 833,
      "wins": 698,
      "winRatePct": 83.79351740696278,
      "medianWave": 20,
      "meanWave": 19.292917166866747,
      "avgDps": 17356.41583253271,
      "avgCombos": 0.78031212484994,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "glacier_0",
      "coreName": "GLACIER-0",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 833,
      "winRatePct": 100,
      "medianWave": 20,
      "meanWave": 20,
      "avgDps": 18795.059741731828,
      "avgCombos": 0.8967587034813925,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "shatterpoint",
      "coreName": "SHATTERPOINT",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 822,
      "winRatePct": 98.67947178871549,
      "medianWave": 20,
      "meanWave": 19.93997599039616,
      "avgDps": 18679.31368771845,
      "avgCombos": 0.885954381752701,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "permafrost_v",
      "coreName": "PERMAFROST-V",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 749,
      "winRatePct": 89.91596638655463,
      "medianWave": 20,
      "meanWave": 19.516206482593038,
      "avgDps": 17850.887359452703,
      "avgCombos": 0.8847539015606243,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "absolute_zero",
      "coreName": "ABSOLUTE-ZERO",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 818,
      "winRatePct": 98.19927971188476,
      "medianWave": 20,
      "meanWave": 19.932773109243698,
      "avgDps": 18664.815542659566,
      "avgCombos": 0.9027611044417767,
      "nanOrCrashCount": 0
    }
  ],
  "liveSpatialAudit": [
    {
      "coreId": "aegis_01",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 20154.04555925353,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "pyroclast_x",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 22798.540128424873,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "monolith_1",
      "runs": 2,
      "wins": 0,
      "avgWave": 9.5,
      "avgDps": 3452.541915352925,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "singularity_9",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 19741.421720280065,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "broker_77",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 27506.581056482813,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "prism_arc",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 19068.201023400034,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "swarmhost_7",
      "runs": 2,
      "wins": 1,
      "avgWave": 13.5,
      "avgDps": 11405.808947301774,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "bastion_zero",
      "runs": 2,
      "wins": 1,
      "avgWave": 17,
      "avgDps": 12489.57134242406,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "glacier_0",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 20751.5536908485,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "shatterpoint",
      "runs": 2,
      "wins": 0,
      "avgWave": 4.5,
      "avgDps": 644.324458732297,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "permafrost_v",
      "runs": 2,
      "wins": 1,
      "avgWave": 13,
      "avgDps": 9496.295418419542,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "absolute_zero",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 19680.471501387183,
      "nanOrCrashCount": 0
    }
  ]
}
```
