# Search, archive, quotes, and the huddle

These steps match Training in the CRM. Nothing here emails a customer or changes the live database by itself.

## Search for a customer

Deal and quote customer fields, New quote, and Talk it in use a search box. Type part of the name. Arrow keys move through the matches. Names are A to Z, and archived names are left out.

New deal, New quote, and Mass quote use **Find customer**. Choosing a name fills contact, email, phone, and address. **New Customer** opens a popup and leaves what you already typed in place.

## Add a customer without leaving the form

On New deal, New quote, and Mass quote, **New Customer** uses the same company name, city, state, phone, contact, and duplicate check. The form you started stays open and the new customer is selected. A vendor name is refused when that company already exists.

## Add a vendor on a quote

On a deal or quote line, choose a vendor already in the list, or click **Add New Vendor**. The popup adds a `crm_vendors` row and selects that vendor. The quote stays open. The popup does not ask for cost or margin.

## Morning huddle emails

An email logged on a contact, company, or deal counts on that rep's emails tally, including mailbox intake saved on the contact. A name like Landon (received) counts as Landon. The same message counts once. The board is yesterday and the week through yesterday.

## Archive a company or a quote

Archive is for a duplicate or a bad quote. It is not delete.

Only commission role **full** (owner or admin) sees Archive and Restore. Setters do not. Delete of a test deal or quote is a separate button. Any signed-in teammate can use it. Shipped, invoiced, paid, and QuickBooks-linked deals stay. The confirm dialog is required, and the company keeps a note of who deleted the deal.

The confirm dialog names the record. If the customer has deals, quotes, contacts, or orders, the dialog says so. Those links stay. Restore is under Companies → Archived.

The columns live in `supabase/migrations/20261112150000_crm_archive_columns.sql`. Until that file is applied, Archive tells you it could not save and leaves the record on the list.

## Paperwork

Customer and vendor packet buttons are on the Docs tab and on the company drawer. If a signed link fails when the download name is attached, the CRM asks again without that name, using the storage path on the button. The files stay in the private `crm-forms` bucket. Nothing is emailed.

## A quote and its deal

**New quote → Start from an open deal** copies that deal's customer, product, quantity, and price. Edit either side and the other updates. The deal value is the total of the quote lines. There is no second value to type.

## Mass quote

**Mass quote** asks for one customer, then two or more of that customer's open opportunities. Each opportunity is one product. It creates one quote with a line per opportunity. The original cards stay on the board with "On quote …". Their dollars are counted on the combined quote, not twice, while that quote is still open. Removing a line drops that link.

The links are stored on the deal custom data the CRM already saves. There is no extra table.

## Expired / Rejected

A deal that has been in **Quote sent** for more than 60 days is ready to move to **Expired / Rejected**. The clock is the day it entered Quote sent, or the quote sent date if that day is missing. Lost deals are left alone.

The column is on the pipeline even before the database has the stage. Deals cannot be saved into that stage until `supabase/migrations/20261116193000_quote_rejected_stage.sql` is applied. Until then the page counts them in a banner and does not move them. After the migration is applied and the page is reloaded, those deals move on their own, the quote is marked declined, and a history line is added.

## Already signed in

If this browser already has a Supabase session, the CRM, vendor portal, and huddle skip the login card on the first paint. Sign-in still checks the team before any CRM read. Saving a field no longer sends the page back to the top. Switching tabs still does.

The calculator Home link goes to the CRM when that session is present, and to the L10 hub otherwise.

## Morning huddle

The scoreboard order is Customer service, Financial snapshot, Logistics, then Sales rep. Sales rep is Rich, Landon, Annie, Patrick, then Team. Log calls, emails, touches, and quotes. Emails logged on a customer and mailbox intake count in that rep's emails column. A name like Landon (received) counts as Landon. The same message counts once. The columns are yesterday and the week through yesterday.

The financial snapshot is hidden for setter logins (Annie, Patrick, and anyone on the setter commission plan). Patrick's week of loads and calls stays under his row. Check a task to mark it done, or add a task for the person who is signed in.

## Reassign a task on the L10

On the Level 10 hub, the Task Tracker and the To-Dos step both show who a task belongs to.

Click a name to reassign. The name on the task is a menu. Choose Rich, Amber, Annie, Josh, Landon, Dan, or Unassigned. It saves immediately. No admin step.

Use the Owner filter at the top and pick All or a person. A new task needs an owner: pick a name, or Unassigned, before you add it.

A task owned by Amber/Annie stays that way until someone picks a different name. Patrick still shows on older tasks and is not offered for a new assignment.
