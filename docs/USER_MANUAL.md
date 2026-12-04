# End User Manual

## 1. Importing Data

1. Open **Intradita** and search for the **Customer Name** you want to review.
2. Select the **date range** you would like to analyze.
3. Export the product report—make sure to choose **"Download Xls by Customer"** as the export option.
4. Return to this app, click **Upload Excel** in the top-right corner, and select the file you just downloaded from Intradita. Your table will load automatically.

---

## 2. Features

### Main Screen Overview

After your file is loaded, you will see your main controls at the top of the table:

![Main toolbar and controls overview](./manual/01_toolbar_overview.png)

1. **Months** — Filter which months appear as columns in the table.
2. **Consignee Name** — Filter rows by specific consignee (warehouse / receiver).
3. **Port** — Filter rows by destination port.
4. **Combine SKUs** — Merge two or more product rows into one combined row (for example, when a product changes packing size or barcode).
5. **Color Code (On / Off)** — Turn Priority row colors (green, yellow, red) on or off.
6. **Export Sheets** — Open the export menu to download or copy your table.

---

### Using the Slicers (Filters)

Slicers let you narrow down your report to only the months, consignees, or ports you want to look at or export. Your **Monthly Average Ordered** and **Totals** update automatically to match your active filters.

* **Months** — Choose which order months to include. Any month you uncheck is hidden from the table and excluded from the Monthly Average calculation.
* **Consignee Name** — Show orders for one or more specific consignees.
* **Port** — Show orders going to one or more specific destination ports.

#### How to use a slicer

![Port slicer dropdown open with checkboxes and Reset filters button](./manual/02_slicer_dropdown.png)

1. Click the **Months**, **Consignee Name**, or **Port** button in the filter bar (**1**).
2. Use **Select All** or **Clear** (**2**) at the top of the menu to quickly check or uncheck everything.
3. Tick or untick the boxes (**3**) for the items you want to see. The number on the right shows how many rows match each choice.
4. To go back to showing all data at once, click **Reset filters** (**4**).

---

### How to Combine SKUs

Use **Combine SKUs** when the same product appears on two or more rows—for example, when a supplier updates the packing size (such as `6 x 50g` to `6 x 48g`) or changes the barcode. Combining merges their monthly order quantities into one single row and recalculates the **Monthly Average Ordered** automatically.

#### Step 1: Select the rows you want to combine

![Selecting two product checkboxes and clicking the Combine button](./manual/03_select_rows_combine.png)

1. Tick the checkboxes on the left side of the table (**1**) for the 2 or more product rows you want to merge.
2. Click the blue **Combine (2)** button (**2**) in the toolbar. *(You can also click **Combine SKUs** first and search for products inside the pop-up window.)*

#### Step 2: Choose which packing and barcode to keep

![Combine Products pop-up window showing selected products, kept barcode and name, preview, and confirm button](./manual/04_combine_modal.png)

1. **Selected products (1)** — Check that all the rows you want to merge are ticked. You can use the search box here to add or remove items.
2. **Choose which packing & barcode to keep (2)** — Select the product version you want to show in the final table. If needed, you can also adjust the **Kept Barcode** dropdown or edit the **Kept Product Full Name (with Packing)** text box directly.
3. **Combined Output Preview (3)** — Review the combined monthly totals, new **Monthly Average Ordered**, and suggested **Priority** before saving.
4. Click **Combine 2 Products** (**4**) to merge them.

#### Step 3: View, edit, or unmerge combined SKUs

![Combined product row showing the combined link and updated Monthly Average Ordered](./manual/05_combined_row.png)

* The merged items now appear as a single row with a **`· 2 combined`** link (**1**) next to the product name, and the **Monthly Average Ordered** (**2**) is updated automatically.
* **To edit or unmerge later:** Click **`· 2 combined`** (**1**) on that row (or click **Combine SKUs** in the toolbar). Inside the window, you can change the kept name/barcode, add more rows, or click **Unmerge** to separate the rows back to normal.

---

### Other Helpful Features

* **Priority (1, 2, 3):** Each row gets an automatic priority number based on how many months it was ordered (`1` = 4+ months / Green, `2` = 2–3 months / Yellow, `3` = 1 month / Red). Click any row's Priority dropdown to change it manually.
* **Color Code (On / Off):** Click **Color Code** in the toolbar to turn the green, yellow, and red row shading on or off. This setting also controls whether colors appear when you export.
* **Check Order Details:** Click any monthly quantity number in the table to open a quick panel showing the original orders that make up that number.
* **Sort Columns:** Click any blue column header to sort the table from A–Z, Z–A, lowest to highest, or highest to lowest.

---

## 3. Export

When your table is filtered and ready, click the blue **Export Sheets** button in the top-right corner of the screen.

![Export Monthly Analysis Table pop-up showing Excel, Google Sheets, and CSV formats](./manual/06_export_modal.png)

At the top of the pop-up (**4**), you can double-check how many rows and months are included and whether **Color Code** is **On** or **Off**. Everything exported matches your current filters, combined SKUs, and sort order.

Choose one of the **3 export formats**:

1. **Excel Workbook (`.xlsx`)** — Click **Download .xlsx** (**1**) to save a ready-to-use Excel file. Includes all columns (`Customer Name`, `Consignee Name`, `Port`, `Priority`, `Barcode`, `Product Full Name`, `Last Price Offered`, `Currency`, `Date Offered`, your selected month columns, and `Monthly Average Ordered`). If **Color Code** is **On**, the green, yellow, and red Priority row colors are included in the file.
2. **Copy for Google Sheets** — Click **Copy Table** (**2**) to copy the formatted table to your clipboard, then open Google Sheets and press **Ctrl + V** (Windows) or **Cmd + V** (Mac) to paste. Priority row colors are preserved when **Color Code** is **On**, and zero-order months stay clean and blank.
3. **CSV File (`.csv`)** — Click **Download .csv** (**3**) to download a simple plain-text spreadsheet file. Best for uploading into other systems. *(Note: CSV files do not support cell colors.)*
