# AutoParts five-minute demonstration

Start and seed the local stack before presenting. Open two separate browser profiles or contexts for the local customer and administrator accounts. Keep the public demo open for the opening tour. [Setup and local demo accounts](../README.md#demo-dataset) · [Live storefront](https://autoparts-storefront-sigma.vercel.app)

| Time | Show | Expected result |
| --- | --- | --- |
| 0:00–1:00 | On the live homepage select Toyota → Corolla → 2017 → 1.3 XLi MT and choose **Find matching parts**. Open one result. | The catalog preserves the selected vehicle, and the detail page reports that the part fits. The catalog identifies fitment and stock as simulated. |
| 1:00–2:30 | In the local customer profile, sign in and search for `DEMO-TY-YAR-END`. Add one unit, open checkout, and enter a fictional recipient, address and city with `0300-1234567` as the phone. Choose **Place demo order**. | The cart and checkout show PKR and **Simulated cash on delivery**. The order starts as Pending, the cart clears, and the confirmation shows the order number. |
| 2:30–4:00 | In the local administrator profile, open **Orders**, find that order number, and confirm the order. Cancel it from the administrator detail page and refresh the customer order view. | The customer sees the new status. Cancellation restores the reserved unit. **Products** shows the stock and fitment controls used to manage the listing. |
| 4:00–5:00 | Return to the live homepage at desktop width. Open **View 3D rotor**, scroll, then restore the workshop photo. Show the homepage at mobile width and summarize the three tiers. | Native scrolling turns the optional rotor. The mobile view uses the photo and keeps search and fitment available. Next.js calls FastAPI, which owns business rules and PostgreSQL access. |

If the live service or local stack is unavailable, use the screenshots in the same order. [Screenshot gallery](screenshots/final/README.md) · [Architecture](ARCHITECTURE.md)
