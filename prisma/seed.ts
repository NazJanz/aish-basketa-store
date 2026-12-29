import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const SEED_PRODUCTS = [
  {
    name: "Luxury Bridal Bangles & Jhumka Hamper",
    slug: "luxury-bridal-bangles-jhumka-hamper",
    description:
      "An heirloom-inspired Pakistani bridal gift basket handcrafted with velvet-lined gold kundan bangles, traditional antique pearl jhumkas, scented mogra gajra accents, and a keepsake mirror box—wrapped in royal maroon tulle with a personalized calligraphy card.",
    price: "8500.00",
    imageUrl:
      "https://images.unsplash.com/photo-1610694955371-d4a3e0ce4b52?auto=format&fit=crop&w=900&q=80",
    category: "Bridal & Wedding",
    isCustomizable: true,
    customOptions: {
      ribbonColors: ["Royal Maroon", "Antique Gold", "Champagne Blush"],
      bangleSizes: ["2.2", "2.4", "2.6", "2.8"],
      addOns: [
        { name: "Extra Warm Fairy Lights", pricePkr: 180 },
        { name: "Scented Mogra Gajra", pricePkr: 350 },
        { name: "Gold Foil Name Tag", pricePkr: 500 },
      ],
      allowGiftMessage: true,
    },
    stock: 15,
    isFeatured: true,
    isActive: true,
  },
  {
    name: "Midnight Fairy-Light Bouquet Box",
    slug: "midnight-fairy-light-bouquet-box",
    description:
      "A dreamy matte-black presentation box overflowing with velvety crimson roses, delicate baby's breath, warm copper fairy lights, and artisan Belgian-style dark chocolates—crafted for late-night surprises, anniversaries, and proposals.",
    price: "5200.00",
    imageUrl:
      "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=900&q=80",
    category: "Bouquet Boxes",
    isCustomizable: true,
    customOptions: {
      ribbonColors: ["Midnight Black", "Crimson Red", "Champagne Gold"],
      flowerPalette: ["Crimson Roses", "Blush Pink Roses", "Ivory & Gold"],
      addOns: [
        { name: "Extra Ferrero Rocher Pack (8 pcs)", pricePkr: 1200 },
        { name: "Polaroid Photo Strip (3 prints)", pricePkr: 400 },
        { name: "Acrylic Topper ('Happy Anniversary' / 'Love You')", pricePkr: 550 },
      ],
      allowGiftMessage: true,
    },
    stock: 20,
    isFeatured: true,
    isActive: true,
  },
  {
    name: "Rose & Lip Gloss Self-Care Basket",
    slug: "rose-lip-gloss-self-care-basket",
    description:
      "A soft blush pampering basket featuring rosewater facial mist, shimmering hydrating lip gloss, a hand-poured rose-vanilla soy candle, silk scrunchie, and rose-petal bath salts—styled in a woven keepsake tray.",
    price: "4800.00",
    imageUrl:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=80",
    category: "Self-Care",
    isCustomizable: true,
    customOptions: {
      ribbonColors: ["Dusty Rose", "Pearl White", "Lavender"],
      glossShade: ["Rosewood Shimmer", "Clear Honey", "Berry Tint"],
      addOns: [
        { name: "Satin Sleep Mask", pricePkr: 650 },
        { name: "Handwritten Wax-Sealed Letter", pricePkr: 300 },
        { name: "Mini Rose Quartz Roller", pricePkr: 950 },
      ],
      allowGiftMessage: true,
    },
    stock: 25,
    isFeatured: true,
    isActive: true,
  },
  {
    name: "Custom Crochet & Perfume Gift Box",
    slug: "custom-crochet-perfume-gift-box",
    description:
      "Hand-stitched eternal crochet sunflowers and tulips paired with a long-lasting 50ml floral-oud eau de parfum, miniature pearl hair claw, and a woven bookmark—thoughtfully arranged inside a linen-textured magnetic box.",
    price: "6400.00",
    imageUrl:
      "https://images.unsplash.com/photo-1513885535751-8b9238bd345a?auto=format&fit=crop&w=900&q=80",
    category: "Handmade & Crochet",
    isCustomizable: true,
    customOptions: {
      ribbonColors: ["Sage Green", "Warm Beige", "Pastel Lilac"],
      crochetFlower: ["Sunflower", "Pink Tulip", "Lavender Sprig", "Red Rose"],
      fragranceNote: ["Velvet Oud", "White Musk & Rose", "Vanilla Amber"],
      addOns: [
        { name: "Extra Crochet Stem", pricePkr: 600 },
        { name: "Extra Warm Fairy Lights", pricePkr: 180 },
      ],
      allowGiftMessage: true,
    },
    stock: 18,
    isFeatured: true,
    isActive: true,
  },
  {
    name: "Festive Eid Mithai & Bracelet Hamper",
    slug: "festive-eid-mithai-bracelet-hamper",
    description:
      "Celebrate Chand Raat and Eid with a curated festive hamper packed with assorted pistachio barfi and almond ladoo, a delicate gold-plated charm bracelet, traditional glass chooriyan, and an embossed Eid Mubarak greeting card.",
    price: "5900.00",
    imageUrl:
      "https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=900&q=80",
    category: "Festive & Eid",
    isCustomizable: true,
    customOptions: {
      ribbonColors: ["Emerald Green", "Gold", "Ivory"],
      mithaiSelection: ["Assorted Pistachio & Almond", "Sugar-Free Dry Fruit Mix"],
      addOns: [
        { name: "Organic Mehndi Cones (Set of 2)", pricePkr: 350 },
        { name: "Attar Roll-On (12ml)", pricePkr: 700 },
        { name: "Eidi Envelope Set (5 pcs)", pricePkr: 400 },
      ],
      allowGiftMessage: true,
    },
    stock: 30,
    isFeatured: false,
    isActive: true,
  },
  {
    name: "Birthday Keepsake Box",
    slug: "birthday-keepsake-box",
    description:
      "A joyful all-in-one birthday surprise box featuring a ceramic aesthetic mug, gourmet chocolate truffles, scented vanilla birthday candle, mini dried flower bouquet, and confetti-filled keepsake lid customizable with the recipient's name.",
    price: "4200.00",
    imageUrl:
      "https://images.unsplash.com/photo-1512909006721-3d6018887383?auto=format&fit=crop&w=900&q=80",
    category: "Birthdays",
    isCustomizable: true,
    customOptions: {
      ribbonColors: ["Blush Pink", "Sky Blue", "Champagne Gold", "Lilac"],
      boxTheme: ["Pastel Aesthetic", "Classic Gold & White", "Floral Garden"],
      addOns: [
        { name: "Personalized Name Vinyl on Box Lid", pricePkr: 450 },
        { name: "Mini Polaroid Collage (4 prints)", pricePkr: 500 },
        { name: "Extra Warm Fairy Lights", pricePkr: 180 },
      ],
      allowGiftMessage: true,
    },
    stock: 22,
    isFeatured: false,
    isActive: true,
  },
];

async function main() {
  console.log("Seeding Aish Basketa database...");

  const adminPasswordHash = await bcrypt.hash("Admin@1234", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@aishbasketa.pk" },
    update: {
      name: "Aish Basketa Admin",
      role: Role.ADMIN,
    },
    create: {
      name: "Aish Basketa Admin",
      email: "admin@aishbasketa.pk",
      password: adminPasswordHash,
      phone: "+92 300 0000000",
      address: "Lahore, Pakistan",
      role: Role.ADMIN,
    },
  });

  console.log(`Seeded admin user: ${admin.email} (${admin.role})`);

  for (const product of SEED_PRODUCTS) {
    const seededProduct = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        name: product.name,
        description: product.description,
        price: product.price,
        imageUrl: product.imageUrl,
        category: product.category,
        isCustomizable: product.isCustomizable,
        customOptions: product.customOptions,
        stock: product.stock,
        isFeatured: product.isFeatured,
        isActive: product.isActive,
      },
      create: product,
    });

    console.log(
      `Seeded product: ${seededProduct.name} (PKR ${seededProduct.price.toString()})`
    );
  }

  console.log("Seeding completed successfully.");
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
