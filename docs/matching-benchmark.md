# Matching benchmark

Run this command from the repository root.

```powershell
./.venv/Scripts/python -m benchmarks.matching --trials 120 --people 24 --seed 2701
```

The synthetic dataset contains 120 projects with four open roles and 24 students per project. Student skills and availability are generated from seed 2701. Most students are free in only part of the week. Every seventh project has no qualified data candidate. A complete team must fill every role and share at least four hours per week with the owner.

| Approach | Roles | Required skills | Full feasible teams | Shared hours | Points | Median ms | P95 ms | Replacement |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Individual ranking | 86.9% | 86.9% | 0.8% | 0.8 | 76.0 | 0.116 | 0.157 | 18.8% |
| Greedy | 81.5% | 81.5% | 39.2% | 5.0 | 69.2 | 0.115 | 0.151 | 53.1% |
| Constraint solver | 94.8% | 94.8% | 80.0% | 4.9 | 76.9 | 10.424 | 14.976 | 66.7% |

These are measured local Python results. Timing covers matching only and excludes database, network and rendering time. Each generated role has one mandatory skill, so role and required-skill coverage are equal in this dataset. Shared hours and preference points are averages over every trial, including partial teams. Greedy can retain slightly more shared time by leaving more roles empty. Preference points use the same proficiency, preferred-skill, interest and time weights as the application.

Individual ranking independently takes the best fit for each role, then drops duplicate students. Greedy fills roles in a fixed order while preserving shared time and unique membership. The constraint solver optimizes team coverage first, then preference points. The replacement calculation uses the same confirmed and declined teammates for all methods in the 96 trials where the solver found a complete feasible team. Replacement succeeds when all remaining seats can still be filled with the required overlap.
