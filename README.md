# Occupational cancer recorded by Brazilian surveillance compared with Global Burden of Disease estimates, 2007-2023

Code and aggregated data for the manuscript of the same title by Juliano dos Santos (Ministry of Management and Innovation in Public Services, Brasília, Brazil).

The study covers work-related cancer notifications in the Brazilian Notifiable Diseases Information System (SINAN) from 2007 to 2023 and estimates from the Global Burden of Disease Study 2023 (GBD 2023), for Brazil and its 27 states, by period, sex and cancer site. We compared SINAN notifications for seven cancer sites with a benchmark calculated by multiplying GBD incidence by the fraction of years lived with disability attributable to occupational carcinogens. The ratio compares aggregate counts and cannot estimate individual reporting completeness. Uncertainty in the benchmark is propagated by Monte Carlo simulation (2,000 draws, seed 20261213). Post hoc scenarios with other dependence assumptions for the national ratio (Table S8 of the manuscript) are in `S8/`, described in [S8/README.md](S8/README.md).

A versioned copy of this repository will be deposited in Zenodo with a DOI when the manuscript is accepted.

## Contents

| Folder or file | What it holds |
|---|---|
| `agrega-sinan.js` | Aggregates the SINAN CANC annual files into the counts in `agregados_sinan/` (only aggregated counts leave this step) |
| `analise-oe.js` | Main analysis, notified-to-expected ratios with Monte Carlo intervals, written to `resultados_oe/` |
| `analise-agentes-fora.js` | Notifications outside the seven matched sites and exposures recorded in SINAN against GBD deaths by agent |
| `figuras.js` | Figures 1 to 3 in SVG from `resultados_oe/` |
| `reconciliacao/` | Sensitivity analyses and checks (age groups, year of diagnosis, duplicates, French fractions for mesothelioma, SIM deaths, rescaled asbestos component, matching agents, population per state, RECORD flow) |
| `agregados_sinan/` | National SINAN counts by year (record flow and field completeness) and by three-character ICD-10 code, with the checksums of the two detailed tables that `agrega-sinan.js` generates locally (see SINAN below) |
| `resultados_oe/` | Every result table behind the manuscript tables and figures; `precisao_ampliada/` keeps the same tables with more decimal places |
| `figuras/` | Figures 1 to 3 as submitted, in SVG |
| `S8/` | Python program and reference output for the dependence scenarios in Table S8 ([S8/README.md](S8/README.md)) |
| `gbd/SHA256SUMS.txt` | Checksums of the GBD 2023 files used |

Scripts, comments and column names are in Portuguese. The main terms are `notificados` (notified cases), `esperado` (expected cases), `razao_pct` (notified-to-expected ratio, %), `li` and `ls` (lower and upper limits of the 95% uncertainty interval), `sitio` (cancer site), `UF` (state), `Masculino` and `Feminino` (men and women), `obitos` (deaths) and `incidencia_gbd` (GBD incident cases).

## Data sources

**GBD 2023.** Estimates were retrieved from the GBD Results Tool (https://vizhub.healthdata.org/gbd-results/) on 13, 14 and 16 December 2026. The IHME user agreement does not allow the downloaded files to be hosted here, so they are not included. The queries are listed in Table S2 of Online Resource 1 of the manuscript, and the file checksums are in `gbd/SHA256SUMS.txt`. The scripts look for the zip files in one folder, by these name prefixes.

| Prefix | Content |
|---|---|
| `A1_PAF_carcinogenos_UF_sexo_2007-2022` and `A1_PAF_carcinogenos_UF_sexo_2023` | PAF of occupational carcinogens (rei 127), deaths and YLDs, Brazil and 27 states, by sex |
| `A2_` | Deaths attributable to each of the 13 occupational carcinogens (rei 150 to 162), Brazil, 2023 |
| `B_incidencia` | Incident cases of the seven cancers, Brazil and 27 states, by sex, 2007-2023 |
| `C_` and `D_` | Incident cases and PAF for YLDs by five-year age group, Brazil, 2007, 2015 and 2023 |
| `E_` | PAF of occupational exposure to asbestos (rei 150), Brazil, by sex, 2007-2023 |

The GBD Results Tool exports labels in the language of its interface, and these files were downloaded in Portuguese, which the scripts expect (for example `Percentual`, `Mesotelioma`, `Masculino`).

Source: Institute for Health Metrics and Evaluation. Used with permission. All rights reserved.

Cite the GBD data as Global Burden of Disease Collaborative Network. Global Burden of Disease Study 2023 (GBD 2023) Results. Seattle, United States: Institute for Health Metrics and Evaluation (IHME), 2024.

**SINAN.** The annual public files of work-related cancer (CANC) for 2007 to 2023 were downloaded from DATASUS on 20 September 2026 with PySUS 2.11.2 and exported to one CSV per year (`SINAN_CANC_<year>_BRUTO.csv`). They are public and de-identified, but individual records are not redistributed here. The scripts that read them (`agrega-sinan.js` and several in `reconciliacao/`) print or write only aggregated counts.

Two detailed tables written by `agrega-sinan.js` are not distributed, because many of their groups hold a single notification and the exposure table would show the recorded exposures of those groups. They are counts by year, state of residence, sex, age group and three-character code (`02_agregado_ano_uf_sexo_faixa_cid3.csv`) and the 16 exposure fields by year, state, sex and code (`03_exposicoes_ano_uf_sexo_cid3.csv`). Running `agrega-sinan.js` on the public DATASUS files recreates both in `agregados_sinan/`, and `agregados_sinan/SHA256SUMS_local.txt` gives the checksums a local run should match. The analysis scripts read them from there. The counts behind the manuscript tables, by state, site, period, sex and year, are in `resultados_oe/`.

**SIM.** Deaths coded C45 and C38.4 were counted from the DATASUS files DOBR2007 to DOBR2023 by `reconciliacao/sim-mesotelioma.js` and `reconciliacao/dbc.js`, which reads the compressed DBC format without other software. The counts are in `resultados_oe/sim_c45_c384_obitos_2007_2023.csv`. `reconciliacao/amianto-reescalado.js` writes the 2023 values cited in the note to Table S6 (GBD 2023 mesothelioma deaths and incident cases, SIM deaths coded C45 and C38.4) to `resultados_oe/mesotelioma_gbd_sim_2023.csv`.

**IBGE.** Resident population estimated for 1 July 2015 by state, SIDRA table 6579, variable 9324, in `resultados_oe/ibge_populacao_uf_2015_sidra6579.json`.

## How to run

Requirements are Node.js 24 and `tar` (on Windows, the `tar.exe` in System32). No packages need to be installed. Table S8 also needs Python and NumPy ([S8/README.md](S8/README.md)). Run the commands from the repository root in this order, because later steps read earlier outputs.

```
node agrega-sinan.js <folder with SINAN_CANC_<year>_BRUTO.csv> agregados_sinan
node analise-oe.js <GBD folder> agregados_sinan resultados_oe
node analise-agentes-fora.js <GBD folder> agregados_sinan resultados_oe
node reconciliacao/sim-mesotelioma.js <temporary folder> resultados_oe
node reconciliacao/dedup-chave.js <folder with SINAN_CANC_<year>_BRUTO.csv> resultados_oe
node reconciliacao/ano-diagnostico.js <folder with SINAN_CANC_<year>_BRUTO.csv> resultados_oe
node reconciliacao/agente-concordante.js <folder with SINAN_CANC_<year>_BRUTO.csv>
node reconciliacao/record-fluxo-uf.js <folder with SINAN_CANC_<year>_BRUTO.csv> resultados_oe
node reconciliacao/paf-por-idade.js <GBD folder> <C_ zip> <D_ zips> --oe resultados_oe
node reconciliacao/mesotelioma-lacourt.js resultados_oe
node reconciliacao/sensibilidade-sim.js resultados_oe
node reconciliacao/amianto-reescalado.js <GBD folder> resultados_oe
node reconciliacao/populacao-uf.js resultados_oe
node figuras.js resultados_oe figuras <suffix>
python S8/monte_carlo_local.py <GBD folder>
```

`analise-oe.js` writes each table twice, rounded as in the manuscript and with more decimal places in `resultados_oe/precisao_ampliada/`, which the sensitivity scripts read. `sim-mesotelioma.js` downloads the 17 DOBR files from the DATASUS FTP site (about 1.8 GB) and deletes each one after counting. `c384-notificacoes.js` and `reconcilia.js` print checks to the console only, and `resultados_oe/saida_console.txt` keeps the console output of `analise-oe.js`. With the GBD files listed above and the two tables generated by `agrega-sinan.js`, the scripts reproduce the files in `resultados_oe/` exactly.

## License

The code is released under the MIT License (`LICENSE`). The SINAN, SIM and IBGE aggregates are released under CC BY 4.0. Values derived from GBD 2023 remain subject to the IHME Free-of-Charge Non-commercial User Agreement and must carry the source identifier above.
