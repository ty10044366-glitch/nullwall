# NULLWALL — 10,000-Run Monte-Carlo Balance Report

- **Total Analytical Monte-Carlo Runs**: 10,000 (~833–834 runs per core across 12 Guardian Cores)
- **Benchmark Stage**: Stage 1 — 1-1 Ingress Gate (20 Waves, Armors: swarm_poly)
- **Simulation Runtime**: 7.32s (10,000 analytical runs) + 3.99s (24 live spatial `CombatEngine` runs @ `dt=0.033s`)
- **NaN / Crash Count**: **0** (10,000-run sim) | **0** (live `CombatEngine` audit)
- **Base Median Win Rate (8 Cores)**: **89.98%**
- **DLC 1 Median Win Rate (4 Cores)**: **96.70%**
- **Horizontal DLC Parity Delta**: **+6.72%** (Target: within ±8.0%) — **PASS**

## Per-Core 10,000-Run Monte-Carlo Summary

| Core | Pool | Runs | Win Rate | Median Wave | Mean Wave | Avg DPS | Avg Combos | NaN/Crash |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEGIS-01 (`aegis_01`) | Base | 834 | 99.3% | 20.0 | 19.96 | 18,726 | 0.64 | 0 |
| PYROCLAST-X (`pyroclast_x`) | Base | 834 | 85.4% | 20.0 | 19.34 | 17,508 | 0.61 | 0 |
| MONOLITH-1 (`monolith_1`) | Base | 834 | 72.1% | 20.0 | 18.82 | 16,569 | 0.00 | 0 |
| SINGULARITY-9 (`singularity_9`) | Base | 834 | 100.0% | 20.0 | 20.00 | 18,795 | 0.90 | 0 |
| BROKER-77 (`broker_77`) | Base | 833 | 89.4% | 20.0 | 19.47 | 17,773 | 0.50 | 0 |
| PRISM-ARC (`prism_arc`) | Base | 833 | 90.5% | 20.0 | 19.58 | 17,976 | 0.79 | 0 |
| SWARMHOST-7 (`swarmhost_7`) | Base | 833 | 99.6% | 20.0 | 19.98 | 18,760 | 0.67 | 0 |
| BASTION-ZERO (`bastion_zero`) | Base | 833 | 79.0% | 20.0 | 19.00 | 16,789 | 0.73 | 0 |
| GLACIER-0 (`glacier_0`) | DLC 1 | 833 | 100.0% | 20.0 | 20.00 | 18,795 | 0.87 | 0 |
| SHATTERPOINT (`shatterpoint`) | DLC 1 | 833 | 97.4% | 20.0 | 19.88 | 18,559 | 0.87 | 0 |
| PERMAFROST-V (`permafrost_v`) | DLC 1 | 833 | 84.6% | 20.0 | 19.24 | 17,325 | 0.78 | 0 |
| ABSOLUTE-ZERO (`absolute_zero`) | DLC 1 | 833 | 96.0% | 20.0 | 19.84 | 18,483 | 0.96 | 0 |

## Live Spatial `CombatEngine` Audit (dt = 0.033s, Stage 1-1)

| Core | Runs | Wins | Avg Wave | Avg DPS | NaN/Crash |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `aegis_01` | 2 | 1/2 | 14.5 | 4,044 | 0 |
| `pyroclast_x` | 2 | 1/2 | 16.0 | 4,344 | 0 |
| `monolith_1` | 2 | 0/2 | 14.5 | 4,673 | 0 |
| `singularity_9` | 2 | 1/2 | 13.5 | 3,207 | 0 |
| `broker_77` | 2 | 0/2 | 6.5 | 561 | 0 |
| `prism_arc` | 2 | 0/2 | 6.0 | 403 | 0 |
| `swarmhost_7` | 2 | 2/2 | 20.0 | 6,684 | 0 |
| `bastion_zero` | 2 | 0/2 | 7.5 | 698 | 0 |
| `glacier_0` | 2 | 0/2 | 7.5 | 643 | 0 |
| `shatterpoint` | 2 | 0/2 | 6.5 | 456 | 0 |
| `permafrost_v` | 2 | 1/2 | 11.5 | 2,740 | 0 |
| `absolute_zero` | 2 | 1/2 | 15.0 | 3,395 | 0 |

## Outlier & Balance Notes

- **MONOLITH-1** (`monolith_1`): 72.1% win rate (-21.2% vs overall median 93.3%).

## Raw JSON Summary

```json
{
  "totalRuns": 10000,
  "stageId": 1,
  "stageName": "1-1 Ingress Gate",
  "simElapsedSec": 7.32,
  "liveAuditElapsedSec": 3.99,
  "totalNanOrCrash": 0,
  "liveAuditCrashes": 0,
  "baseMedianWinRatePct": 89.98,
  "dlcMedianWinRatePct": 96.7,
  "horizontalParityDeltaPct": 6.72,
  "parityTargetPct": 8,
  "parityPassed": true,
  "stabilityPassed": true,
  "outliers": [
    {
      "coreId": "monolith_1",
      "coreName": "MONOLITH-1",
      "winRatePct": 72.06,
      "deltaFromMedianPct": -21.21
    }
  ],
  "cores": [
    {
      "coreId": "aegis_01",
      "coreName": "AEGIS-01",
      "pool": "Base",
      "runs": 834,
      "wins": 828,
      "winRatePct": 99.28057553956835,
      "medianWave": 20,
      "meanWave": 19.964028776978417,
      "avgDps": 18725.673267539056,
      "avgCombos": 0.6402877697841727,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "pyroclast_x",
      "coreName": "PYROCLAST-X",
      "pool": "Base",
      "runs": 834,
      "wins": 712,
      "winRatePct": 85.37170263788968,
      "medianWave": 20,
      "meanWave": 19.339328537170264,
      "avgDps": 17507.985441597342,
      "avgCombos": 0.6067146282973621,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "monolith_1",
      "coreName": "MONOLITH-1",
      "pool": "Base",
      "runs": 834,
      "wins": 601,
      "winRatePct": 72.06235011990407,
      "medianWave": 20,
      "meanWave": 18.822541966426858,
      "avgDps": 16568.76284636856,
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
      "avgCombos": 0.8980815347721822,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "broker_77",
      "coreName": "BROKER-77",
      "pool": "Base",
      "runs": 833,
      "wins": 745,
      "winRatePct": 89.4357743097239,
      "medianWave": 20,
      "meanWave": 19.46938775510204,
      "avgDps": 17773.144286887644,
      "avgCombos": 0.49939975990396157,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "prism_arc",
      "coreName": "PRISM-ARC",
      "pool": "Base",
      "runs": 833,
      "wins": 754,
      "winRatePct": 90.51620648259305,
      "medianWave": 20,
      "meanWave": 19.578631452581032,
      "avgDps": 17976.048932536956,
      "avgCombos": 0.7887154861944778,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "swarmhost_7",
      "coreName": "SWARMHOST-7",
      "pool": "Base",
      "runs": 833,
      "wins": 830,
      "winRatePct": 99.63985594237695,
      "medianWave": 20,
      "meanWave": 19.98199279711885,
      "avgDps": 18759.583044969582,
      "avgCombos": 0.6698679471788715,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "bastion_zero",
      "coreName": "BASTION-ZERO",
      "pool": "Base",
      "runs": 833,
      "wins": 658,
      "winRatePct": 78.99159663865547,
      "medianWave": 20,
      "meanWave": 19.00360144057623,
      "avgDps": 16788.664175048056,
      "avgCombos": 0.7334933973589436,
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
      "avgCombos": 0.8727490996398559,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "shatterpoint",
      "coreName": "SHATTERPOINT",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 811,
      "winRatePct": 97.35894357743096,
      "medianWave": 20,
      "meanWave": 19.87875150060024,
      "avgDps": 18559.481840118497,
      "avgCombos": 0.8727490996398559,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "permafrost_v",
      "coreName": "PERMAFROST-V",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 705,
      "winRatePct": 84.63385354141657,
      "medianWave": 20,
      "meanWave": 19.237695078031212,
      "avgDps": 17324.58511657878,
      "avgCombos": 0.7815126050420168,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "absolute_zero",
      "coreName": "ABSOLUTE-ZERO",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 800,
      "winRatePct": 96.03841536614645,
      "medianWave": 20,
      "meanWave": 19.839135654261703,
      "avgDps": 18483.331309991027,
      "avgCombos": 0.963985594237695,
      "nanOrCrashCount": 0
    }
  ],
  "liveSpatialAudit": [
    {
      "coreId": "aegis_01",
      "runs": 2,
      "wins": 1,
      "avgWave": 14.5,
      "avgDps": 4043.5003096420755,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "pyroclast_x",
      "runs": 2,
      "wins": 1,
      "avgWave": 16,
      "avgDps": 4344.266253227317,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "monolith_1",
      "runs": 2,
      "wins": 0,
      "avgWave": 14.5,
      "avgDps": 4673.100918314331,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "singularity_9",
      "runs": 2,
      "wins": 1,
      "avgWave": 13.5,
      "avgDps": 3207.1328804881173,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "broker_77",
      "runs": 2,
      "wins": 0,
      "avgWave": 6.5,
      "avgDps": 560.8125715095396,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "prism_arc",
      "runs": 2,
      "wins": 0,
      "avgWave": 6,
      "avgDps": 403.22891551921464,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "swarmhost_7",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 6684.257427802804,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "bastion_zero",
      "runs": 2,
      "wins": 0,
      "avgWave": 7.5,
      "avgDps": 698.2946566210653,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "glacier_0",
      "runs": 2,
      "wins": 0,
      "avgWave": 7.5,
      "avgDps": 642.7726181529176,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "shatterpoint",
      "runs": 2,
      "wins": 0,
      "avgWave": 6.5,
      "avgDps": 456.29397562118396,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "permafrost_v",
      "runs": 2,
      "wins": 1,
      "avgWave": 11.5,
      "avgDps": 2739.745268075178,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "absolute_zero",
      "runs": 2,
      "wins": 1,
      "avgWave": 15,
      "avgDps": 3394.7446373020875,
      "nanOrCrashCount": 0
    }
  ]
}
```
