# Top vendors first

Staff only. This is the vendor portal (Vendors tab), not a customer page. Nothing here shows a balance or a supplier cost.

When a category is selected, or a search is exactly a category or product-line name, the board and the vendor list use this order. Search inside a selected category keeps the same order. Product lines use it for the vendors on that line (Add product, and the vendor count on the product-line table).

No new columns. The order reads data the portal already loads.

## Order

1. **Stage.** Buying from, then Approved, then Vetting, then Prospect, then Dormant, then Do not use.
2. **Preferred.** A vendor with `crm_vendor_products.preferred` for a product in the selected category moves up inside that stage. The product matches the category name, an alias, or the product line on the linked product. If nobody is marked preferred for that category, this step changes nothing.
3. **Scorecard.** The latest `crm_vendor_scores` row is the one that counts (`values_fit`, `delivery_speed`, `communication`). Utilize means all three are 4 or 5, and those vendors rank above other scored vendors in the stage. Then the higher average of the three. A vendor with no complete score sorts after scored vendors. The score table can be empty. The same order applies when ratings are saved.
4. **Volume, then last order.** `crm_vendors.volume_amount` descending when that row in the selected category has a number, then `crm_vendors.last_order_date` descending. Empty values sort after values that are present. Volume on a different category does not count.
5. **Name.**

Setters do not receive volume, terms, last price, or open bill balances. Those fields are not shown on setter views, and missing volume does not change their order. Owners still see the existing spend and bills columns on the vendor list. This order does not add them.
