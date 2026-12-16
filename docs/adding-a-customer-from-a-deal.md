# Find a customer or add one on a new deal

On the Pipeline, **New deal** stays on that form. **Find customer** is a search box. Type part of the name, then choose the customer. Contact, email, phone, billing address, and ship-to fill in from that company. The brief description and sales rep you already typed stay as they are.

**New Customer** opens a popup. The deal stays open behind it. Company name is required. City, state, and company phone are optional. A primary contact name, email, and phone are optional. If you enter a contact email or phone, add the contact's name too.

Save customer writes a company with the same fields as **New company** for a customer: name, type `customer`, follow-up list `active`, and the sales rep on the deal as the owner. City and state, when you enter them, save on the billing address (`City, ST`). A company phone saves in `custom.phone`. There is no new column.

If you entered a contact name, that person is added on `crm_contacts` with name, email, and phone. The popup closes. The new company is selected on the deal, and the new contact is selected too. Create deal stores that contact on the deal so the quote uses it.

If a company with the same name already exists, ignoring capitals and extra spaces at the ends, the popup does not insert another row. It offers that customer so you can pick it. A vendor with the same name is not offered as the customer. Choose a different name instead.

New quote and Mass quote use the same Find customer search and the same New Customer popup. The quote form stays open.

This does not change the database shape.
