# directory.json

Real beauty businesses in Uzbekistan, loaded by `python manage.py load_directory`.

- Source: [Overture Maps](https://overturemaps.org) places, release 2026-12-16.0. The records come from Meta (CDLA-Permissive-2.0), Foursquare (Apache-2.0), Microsoft (CDLA-Permissive-2.0) and AllThePlaces (CC0-1.0). Keep the credit on the pages.
- Districts of Tashkent: assigned with the borders in Overture divisions, © OpenStreetMap contributors, ODbL-1.0.
- Kept: a confidence of at least 0.5 (Bukhara 0.2, because it has few records) and at least one contact. Categories were assigned from the name and the type in the data.
- Added later from lower confidences (0.2 and up): 78 of 195 records, picked by hand because their names are those of beauty businesses. More of these may be closed or out of date.
- Regions: 50 records outside Tashkent, picked by hand from about 100. The source has none that qualify in Namangan, Syrdarya, Khorezm, Kashkadarya and Karakalpakstan.
- Left out: shops, schools, duplicates, e-mail addresses, and listings named after one person, whose number may be private.

- `google_place_id`: the same business on Google Maps, matched by name and position. It is the only thing from Google that may be stored; the page loads the rest live with Google's Places UI Kit. 99 have one so far.

No photos, ratings, reviews, prices or hours: the source has none. Do not add them from Google Maps or Yandex Maps, whose terms forbid copying and whose photos belong to the people who took them.
