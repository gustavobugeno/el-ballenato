import unicodedata

from django.core.management.base import BaseCommand
from django.db import transaction

from inventory.models import Category


SEAFOOD_CATEGORIES = [
    "Pescados",
    "Crustáceos",
    "Moluscos",
    "Cefalópodos",
    "Conservas del mar",
    "Otros productos del mar",
]

CATEGORY_KEYWORDS = {
    "Cefalópodos": (
        "pulpo", "pulpito", "calamar", "sepia",
    ),
    "Crustáceos": (
        "camaron", "langostino", "centolla", "jaiba", "cangrejo",
        "langosta", "bogavante", "gamba", "cigala",
    ),
    "Moluscos": (
        "mejillon", "almeja", "ostra", "ostion", "cholga", "vieira",
        "berberecho", "caracol",
    ),
    "Conservas del mar": (
        "conserva", "enlatado", "escabeche",
    ),
    "Pescados": (
        "pescado", "atun", "salmon", "merluza", "reineta", "corvina",
        "sardina", "anchoa", "bacalao", "congrio", "trucha", "jurel",
        "caballa", "raya",
    ),
}


def normalize(value):
    return (
        unicodedata.normalize("NFKD", value)
        .encode("ascii", "ignore")
        .decode("ascii")
        .casefold()
    )


def category_for_product(product, categories):
    description = product.descripcion or ""
    searchable_text = normalize(f"{product.nombre} {description}")
    for category_name, keywords in CATEGORY_KEYWORDS.items():
        if any(normalize(keyword) in searchable_text for keyword in keywords):
            return categories[category_name]
    return categories["Otros productos del mar"]


class Command(BaseCommand):
    help = "Crea las categorías de productos del mar y retira las categorías genéricas."

    @transaction.atomic
    def handle(self, *args, **options):
        categories = {
            name: Category.objects.get_or_create(nombre=name)[0]
            for name in SEAFOOD_CATEGORIES
        }

        legacy_categories = Category.objects.exclude(nombre__in=SEAFOOD_CATEGORIES)
        for legacy_category in legacy_categories.iterator():
            products = legacy_category.products.all()
            for product in products.iterator():
                product.category = category_for_product(product, categories)
                product.save(update_fields=["category", "updated_at"])
            legacy_category.delete()

        self.stdout.write(
            self.style.SUCCESS("Categorías de productos del mar listas.")
        )
