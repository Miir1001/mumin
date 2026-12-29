from django.test import SimpleTestCase

from apps.businesses.query import parse_query

DISTRICTS = {
    "mirabad": ["Mirobod", "Мирабад", "Mirabad"],
    "mirzo-ulugbek": ["Mirzo Ulugʻbek", "Мирзо-Улугбек", "Mirzo Ulugbek"],
}


class ParseQueryTests(SimpleTestCase):
    def check(self, text, words, **expected):
        parsed = parse_query(text, DISTRICTS)
        self.assertEqual(parsed.words, words, text)
        for name in ("district", "max_price", "open", "sort"):
            self.assertEqual(getattr(parsed, name), expected.get(name), f"{text}: {name}")

    def test_english(self):
        self.check("Barbershop near me", ["barbershop"], sort="nearest")
        self.check("Best manicure in Mirabad", ["manicure"], sort="rating", district="mirabad")
        self.check("Haircut under 150,000 UZS", ["haircut"], max_price=150_000)
        self.check("haircut under 150k", ["haircut"], max_price=150_000)
        self.check("Beauty salons open today", ["beauty", "salons"], open="today")

    def test_russian(self):
        self.check("Лучший маникюр в Мирабаде", ["маникюр"], sort="rating", district="mirabad")
        self.check("стрижка до 150 тысяч сум", ["стрижка"], max_price=150_000)
        self.check("массаж рядом со мной открыто сейчас", ["массаж"], sort="nearest", open="now")

    def test_uzbek(self):
        self.check("Mirobodda eng yaxshi manikyur", ["manikyur"], sort="rating", district="mirabad")
        self.check("soch olish 150 000 soʻmgacha", ["soch", "olish"], max_price=150_000)
        self.check("soch olish 150 ming so'mgacha", ["soch", "olish"], max_price=150_000)
        self.check("Mirzo Ulug'bek tumanida massaj", ["massaj"], district="mirzo-ulugbek")

    def test_plain_words_are_left_alone(self):
        self.check("Atlas Hair Studio", ["atlas", "hair", "studio"])
        self.check("", [])
