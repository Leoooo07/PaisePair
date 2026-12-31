# PaisePair

[**Try the live example**](https://hemantlabs.github.io/PaisePair/PaisePair.html) · [Test results](https://github.com/hemantlabs/PaisePair/actions/workflows/check.yml)

Find two ₹5,800 candidates for INV-103. Compare references before you link a payment.

![Sample view of PaisePair](./preview.jpg)

Compare two INR spreadsheets offline. PaisePair pairs each invoice with at most one payment and shows why the remaining records need attention. It runs from a single HTML file or the command line.

[**Download PaisePair.html**](https://github.com/hemantlabs/PaisePair/releases/latest/download/PaisePair.html) · [Release notes](https://github.com/hemantlabs/PaisePair/releases/latest) · [Source ZIP](https://github.com/hemantlabs/PaisePair/archive/refs/heads/main.zip) · [Give feedback](https://github.com/hemantlabs/PaisePair/issues/new?template=feedback.yml)

Open the downloaded HTML file in a desktop browser. It starts with fictional records and runs offline. The source ZIP includes the tests and command-line tool.

## Compare date windows

[Try Match stability](https://hemantlabs.github.io/PaisePair/PaisePair.html#audit). The three-day example has four matches. Same-day matching keeps two. Preview both added and removed pairs before changing your policy. A smaller window can hide a competing candidate, so check the underlying references. The preview leaves exports unchanged.

## Try the sample in a browser

1. The sample includes seven fictional invoices and eight payments. With a three-day window, four pairs total **₹50,290.50**, five individual records need review and two have no match.
2. Select **Review** and search for `Banyan`. Choose **View candidates** on invoice `INV-103`. Payments `PAY-503` and `PAY-504` are both ₹5,800, one day before and one day after the invoice. Neither is assigned. Close the list and choose **Export filtered (3)** to save the three records.
3. Choose **Import CSVs** to download example files or compare your own. **Export all results** saves every record, including those hidden by the current filter.

The app makes no network requests. It keeps the comparison in memory. Use **Clear & load sample** or close the tab when finished. Input files and downloaded reports remain on your device. Keep real records outside the repository.

If a payment looks wrong, check the bank CSV for missing entries or repeated references in [StatementCheck](https://github.com/hemantlabs/StatementCheck) before accepting the match. [Explore all six tools](https://hemantlabs.github.io/hemantlabs/) · [GitHub profile](https://github.com/hemantlabs).

## Prepare the CSV files

Save each table as comma-separated UTF-8. Use one row per transaction. Each file needs a header and at least one data row. The limit is 20,000 data rows and 5 MB per file.

**Invoices**

```csv
id,date,party,amount,reference
INV-101,2026-04-02,Marigold Print,"14,750.00",PO-12
INV-102,2026-04-05,Indigo Paper,3260.50,
```

**Payments**

```csv
id,date,party,amount,reference
PAY-501,02/04/2026,Marigold Print,14750,PO-12
PAY-502,06/04/2026,Indigo Paper,3260.50,
```

| Column | What to enter |
| --- | --- |
| `id` | A unique invoice or payment ID within the file |
| `date` | A calendar date in YYYY-MM-DD or DD/MM/YYYY format, from 1900 onward |
| `party` | The same counterparty name in both files |
| `amount` | A positive INR value up to ₹100 crore with at most two decimal places. Quote values containing commas. |
| `reference` | Optional. Use a shared identifier such as a purchase order when available on both sides. |

Column order can differ. Extra columns are ignored. Each ID, party and reference can have up to 200 characters. When importing the report into a spreadsheet, treat identifiers as text to preserve leading zeros.

## How to read the report

The matcher groups entries by party and exact amount in paise. It ignores case and extra whitespace in party names and references. It checks both sides of the date window, including the endpoints. Payments can precede invoices.

| Result | Rule |
| --- | --- |
| Matched | Each entry is the other's only candidate. When both supply a reference, the references agree. |
| Review | Either side has competing candidates, or both references are present and conflict. A reference alone cannot break a tie. |
| Unmatched | No entry on the other side has the same party and amount within the date window. |

**View candidates** lists possible payments or invoices by date, 20 at a time. You can check every ID, date and reference even when a search hides other rows. Opening the list cannot assign a payment. CSV reports keep the short reason with up to four candidate IDs. Filtered exports include every page of the current results.

A matched pair occupies one result row. All other entries have a row each. The matched total counts each invoice once. Check proposed matches against source documents before posting. Split payments, batches, net deductions, refunds and currency conversion require manual reconciliation.

## Command line

Download the repository and use Node.js 24 or newer. The CLI reads the same matching engine from the adjacent HTML file. No package installation is needed.

```sh
node cli.cjs invoices.csv payments.csv results.csv 3
node --test test.cjs
```

The optional final argument sets the date window in whole days from 0 to 365. It defaults to 3. The CLI refuses to overwrite an existing report.

## Contributing

See how a report about [repeated spaces in party search](https://github.com/hemantlabs/PaisePair/issues/1) led to a [merged fix by @Devesh-Yadav10](https://github.com/hemantlabs/PaisePair/pull/2). Before starting a change, check [open pull requests](https://github.com/hemantlabs/PaisePair/pulls) and read the [contribution guide](./CONTRIBUTING.md).

The initial implementation was built with AI assistance. All examples are fictional.

[MIT license](./LICENSE)
