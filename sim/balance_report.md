# NULLWALL — 10,000-Run Monte-Carlo Balance Report

- **Total Analytical Monte-Carlo Runs**: 10,000 (~833–834 runs per core across 12 Guardian Cores)
- **Benchmark Stage**: Stage 1 — 1-1 Ingress Gate (20 Waves, Armors: swarm_poly)
- **Simulation Runtime**: 7.81s (10,000 analytical runs) + 3.33s (24 live spatial `CombatEngine` runs @ `dt=0.033s`)
- **NaN / Crash Count**: **0** (10,000-run sim) | **0** (live `CombatEngine` audit)
- **Base Median Win Rate (8 Cores)**: **96.28%**
- **DLC 1 Median Win Rate (4 Cores)**: **99.16%**
- **Horizontal DLC Parity Delta**: **+2.88%** (Target: within ±8.0%) — **PASS**

## Per-Core 10,000-Run Monte-Carlo Summary

| Core | Pool | Runs | Win Rate | Median Wave | Mean Wave | Avg DPS | Avg Combos | NaN/Crash |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEGIS-01 (`aegis_01`) | Base | 834 | 99.9% | 20.0 | 19.99 | 15,967 | 0.65 | 0 |
| PYROCLAST-X (`pyroclast_x`) | Base | 834 | 92.6% | 20.0 | 19.71 | 15,486 | 0.62 | 0 |
| MONOLITH-1 (`monolith_1`) | Base | 834 | 86.0% | 20.0 | 19.40 | 15,023 | 0.00 | 0 |
| SINGULARITY-9 (`singularity_9`) | Base | 834 | 100.0% | 20.0 | 20.00 | 15,977 | 0.90 | 0 |
| BROKER-77 (`broker_77`) | Base | 833 | 96.6% | 20.0 | 19.83 | 15,696 | 0.52 | 0 |
| PRISM-ARC (`prism_arc`) | Base | 833 | 95.9% | 20.0 | 19.83 | 15,692 | 0.81 | 0 |
| SWARMHOST-7 (`swarmhost_7`) | Base | 833 | 100.0% | 20.0 | 20.00 | 15,977 | 0.67 | 0 |
| BASTION-ZERO (`bastion_zero`) | Base | 833 | 87.2% | 20.0 | 19.45 | 15,032 | 0.77 | 0 |
| GLACIER-0 (`glacier_0`) | DLC 1 | 833 | 100.0% | 20.0 | 20.00 | 15,977 | 0.87 | 0 |
| SHATTERPOINT (`shatterpoint`) | DLC 1 | 833 | 99.2% | 20.0 | 19.96 | 15,908 | 0.88 | 0 |
| PERMAFROST-V (`permafrost_v`) | DLC 1 | 833 | 90.8% | 20.0 | 19.57 | 15,270 | 0.80 | 0 |
| ABSOLUTE-ZERO (`absolute_zero`) | DLC 1 | 833 | 99.2% | 20.0 | 19.97 | 15,931 | 0.97 | 0 |

## Live Spatial `CombatEngine` Audit (dt = 0.033s, Stage 1-1)

| Core | Runs | Wins | Avg Wave | Avg DPS | NaN/Crash |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `aegis_01` | 2 | 2/2 | 20.0 | 693 | 0 |
| `pyroclast_x` | 2 | 2/2 | 20.0 | 559 | 0 |
| `monolith_1` | 2 | 2/2 | 20.0 | 1,643 | 0 |
| `singularity_9` | 2 | 2/2 | 20.0 | 629 | 0 |
| `broker_77` | 2 | 2/2 | 20.0 | 634 | 0 |
| `prism_arc` | 2 | 2/2 | 20.0 | 612 | 0 |
| `swarmhost_7` | 2 | 2/2 | 20.0 | 586 | 0 |
| `bastion_zero` | 2 | 2/2 | 20.0 | 559 | 0 |
| `glacier_0` | 2 | 2/2 | 20.0 | 542 | 0 |
| `shatterpoint` | 2 | 2/2 | 20.0 | 526 | 0 |
| `permafrost_v` | 2 | 2/2 | 20.0 | 531 | 0 |
| `absolute_zero` | 2 | 2/2 | 20.0 | 562 | 0 |

## Outlier & Balance Notes

- No severe outliers (>15% from overall median) detected.

## Raw JSON Summary

```json
{
  "totalRuns": 10000,
  "stageId": 1,
  "stageName": "1-1 Ingress Gate",
  "simElapsedSec": 7.81,
  "liveAuditElapsedSec": 3.33,
  "totalNanOrCrash": 0,
  "liveAuditCrashes": 0,
  "baseMedianWinRatePct": 96.28,
  "dlcMedianWinRatePct": 99.16,
  "horizontalParityDeltaPct": 2.88,
  "parityTargetPct": 8,
  "parityPassed": true,
  "stabilityPassed": true,
  "outliers": [],
  "cores": [
    {
      "coreId": "aegis_01",
      "coreName": "AEGIS-01",
      "pool": "Base",
      "runs": 834,
      "wins": 833,
      "winRatePct": 99.8800959232614,
      "medianWave": 20,
      "meanWave": 19.99400479616307,
      "avgDps": 15967.29149598295,
      "avgCombos": 0.645083932853717,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "pyroclast_x",
      "coreName": "PYROCLAST-X",
      "pool": "Base",
      "runs": 834,
      "wins": 772,
      "winRatePct": 92.56594724220624,
      "medianWave": 20,
      "meanWave": 19.706235011990408,
      "avgDps": 15485.567599409525,
      "avgCombos": 0.6235011990407674,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "monolith_1",
      "coreName": "MONOLITH-1",
      "pool": "Base",
      "runs": 834,
      "wins": 717,
      "winRatePct": 85.97122302158273,
      "medianWave": 20,
      "meanWave": 19.401678657074342,
      "avgDps": 15023.35207461462,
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
      "avgDps": 15977.28234471768,
      "avgCombos": 0.8980815347721822,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "broker_77",
      "coreName": "BROKER-77",
      "pool": "Base",
      "runs": 833,
      "wins": 805,
      "winRatePct": 96.63865546218487,
      "medianWave": 20,
      "meanWave": 19.82953181272509,
      "avgDps": 15696.270239146294,
      "avgCombos": 0.5150060024009604,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "prism_arc",
      "coreName": "PRISM-ARC",
      "pool": "Base",
      "runs": 833,
      "wins": 799,
      "winRatePct": 95.91836734693877,
      "medianWave": 20,
      "meanWave": 19.827130852340936,
      "avgDps": 15691.67154464217,
      "avgCombos": 0.8079231692677071,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "swarmhost_7",
      "coreName": "SWARMHOST-7",
      "pool": "Base",
      "runs": 833,
      "wins": 833,
      "winRatePct": 100,
      "medianWave": 20,
      "meanWave": 20,
      "avgDps": 15977.144557144304,
      "avgCombos": 0.6698679471788715,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "bastion_zero",
      "coreName": "BASTION-ZERO",
      "pool": "Base",
      "runs": 833,
      "wins": 726,
      "winRatePct": 87.1548619447779,
      "medianWave": 20,
      "meanWave": 19.45498199279712,
      "avgDps": 15032.045010937472,
      "avgCombos": 0.773109243697479,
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
      "avgDps": 15977.28234471768,
      "avgCombos": 0.8727490996398559,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "shatterpoint",
      "coreName": "SHATTERPOINT",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 826,
      "winRatePct": 99.15966386554622,
      "medianWave": 20,
      "meanWave": 19.95798319327731,
      "avgDps": 15908.035657119535,
      "avgCombos": 0.8811524609843937,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "permafrost_v",
      "coreName": "PERMAFROST-V",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 756,
      "winRatePct": 90.75630252100841,
      "medianWave": 20,
      "meanWave": 19.573829531812724,
      "avgDps": 15269.50432745458,
      "avgCombos": 0.7995198079231692,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "absolute_zero",
      "coreName": "ABSOLUTE-ZERO",
      "pool": "DLC 1",
      "runs": 833,
      "wins": 826,
      "winRatePct": 99.15966386554622,
      "medianWave": 20,
      "meanWave": 19.971188475390157,
      "avgDps": 15930.626872048248,
      "avgCombos": 0.9675870348139256,
      "nanOrCrashCount": 0
    }
  ],
  "liveSpatialAudit": [
    {
      "coreId": "aegis_01",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 693.4243425070433,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "pyroclast_x",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 559.3693306135995,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "monolith_1",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 1642.836087525487,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "singularity_9",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 629.0805397871081,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "broker_77",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 633.6376990482898,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "prism_arc",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 611.7186819144263,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "swarmhost_7",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 586.1759734886348,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "bastion_zero",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 559.3781615072404,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "glacier_0",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 542.4262835822169,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "shatterpoint",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 525.7220018157416,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "permafrost_v",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 531.4281621082623,
      "nanOrCrashCount": 0
    },
    {
      "coreId": "absolute_zero",
      "runs": 2,
      "wins": 2,
      "avgWave": 20,
      "avgDps": 562.1998604268977,
      "nanOrCrashCount": 0
    }
  ]
}
```
