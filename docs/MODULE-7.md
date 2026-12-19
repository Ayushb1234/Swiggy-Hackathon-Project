# Module 7 — Campus Intelligence

Module 7 adds campus-scoped insights built from explicitly consented data. It does not use seeded sample popularity scores as real rankings.

## Pages

- `/insights` — authenticated student campus food pulse.
- `/admin/insights` — administrator view, protected by `AdminRoute`.
- `/partner/insights` — restaurant-partner view, protected by `PartnerRoute`.

The same dashboard component is reused, and every API response is scoped to the signed-in account's college and campus. The frontend role label changes by role; it does not grant cross-campus access.

## Data sources

1. `CampusFoodSignal`: manual, separately consented Swiggy dish-line imports. Module 7 adds a keyed `campusKey`. Older signals without this key are excluded; re-syncing a user's order contribution updates the existing signal's campus key.
2. `CampusActivityEvent`: optional CampusLoop filter interactions (cuisine, meal-period, coarse budget bucket and restaurant page views). Raw free-text searches are not accepted by the event API.
3. `RestaurantVote`: Local Gems support and would-order votes. These are community-interest signals, not purchases.
4. Directional demand outlook: a small heuristic comparison of recent and previous contributed item units. It is not a trained forecasting model.

## Privacy

- CampusLoop activity consent and Swiggy order contribution consent are separate controls.
- A user can disable CampusLoop activity sharing; their CampusActivityEvent records are deleted.
- Existing Swiggy contribution revocation deletes that contributor's CampusFoodSignal records.
- Aggregated groups are returned only when at least five distinct contributors are present.
- Campus scoping uses a one-way HMAC key rather than storing raw college/campus identifiers on the event documents.
- No order IDs, payment information, addresses, raw query text or contact data are added to analytics records.

## Configuration

Add a separate backend-only `ANALYTICS_HMAC_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
