# Mock data

Everything the new shop and admin show comes from this folder. Nothing here calls the API.

- `types.ts`: the shape of each record. This is what the screens need from the backend.
- `catalogue.ts`, `orders.ts`, `enquiries.ts`, `content.ts`, `sales.ts`: sample records. **Prices, stock counts, orders, customers, fees and sales figures are made up.**
- `create-store.ts`: a small store kept in the browser's localStorage, so changes survive a refresh. They stay in one browser.
- `stores.ts`: one store per record type, plus every action the screens call (`placeOrder`, `advanceOrder`, `updateProduct` and so on).

To connect the backend, replace the bodies of the hooks and actions in `stores.ts` with API calls. The screens import from there only.

The admin sign-in is not mocked. It still uses the real API session.
