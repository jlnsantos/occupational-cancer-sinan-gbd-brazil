# Table S8 | National dependence scenarios

Run from the repository root with Python and NumPy (tested locally by the study team with Python 3.14.11 and NumPy 2.5.5).

    python S8/monte_carlo_local.py --test
    python S8/monte_carlo_local.py "/path/to/original/GBD/archives"

Use the two A1 files and the B file named in SHA256SUMS.txt. Keep the original archives outside version control. The program checks their hashes, reads the national cells and verifies the benchmark. It uses a fixed numerator of 718 for the 2007-2023 study dataset. Reassess the numerator and benchmark checks before adapting it to other data.

Compare S8/monte_carlo_local.csv with S8/cenarios.csv by column and numeric value. The latter is the aggregate reference output. The six rows with n = 100000 reproduce Table S8. Smaller runs are nested prefixes. These post hoc scenarios do not replace the primary 2,000 draws in Table 1.
