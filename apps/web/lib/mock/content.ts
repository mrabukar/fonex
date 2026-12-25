import type { Article, Homepage } from "./types";

export const sampleHomepage: Homepage = {
  headline: "The right device, the right price.",
  slides: [
    {
      id: "s1",
      productId: "kxd-a5",
      line: "A 6.88-inch HD screen, a 50MP camera and a 5000mAh battery.",
      image: "/shop/a5-orange.webp",
      theme: "navy",
      from: "",
      until: "",
    },
    {
      id: "s2",
      productId: "kxd-15c",
      line: "Black, purple or mint green, with a battery rated at 5000mAh.",
      image: "/shop/15c.webp",
      theme: "green",
      from: "",
      until: "",
    },
    {
      id: "s3",
      productId: "kxd-a17-plus",
      line: "A 6.6-inch HD screen with 50MP and 8MP cameras.",
      image: "/shop/a17-white.webp",
      theme: "amber",
      from: "",
      until: "",
    },
  ],
  hidden: [],
};

// Sample articles, to show the layout.
export const sampleArticles: Article[] = [
  {
    id: "n2",
    slug: "sample-draft-article",
    title: "Sample draft article",
    summary: "A draft only the team can see.",
    body: "<p>Write the article here.</p>",
    image: null,
    published: false,
    publishedAt: null,
  },
  {
    id: "n1",
    slug: "clip-on-earbuds-in-the-shop",
    title: "Clip-on earbuds are in the shop",
    summary: "The T CLIP-210 comes in rose gold, graphite, lilac and beige.",
    body: "<p>The T CLIP-210 clips onto the ear and leaves it open, so you still hear what is around you. It uses Bluetooth 6.0.</p><h2>Four colours</h2><p>Choose rose gold, graphite, lilac or beige.</p><p>This is a sample article, to show how news looks.</p>",
    image: "/shop/clip-lilac.webp",
    published: true,
    publishedAt: "2026-12-20T09:00:00Z",
  },
  {
    id: "n0",
    slug: "solar-fans-with-the-panel-included",
    title: "Solar fans, with the panel included",
    summary: "The desk fan and the stand fan both come with a solar panel in the box.",
    body: "<p>Both Fonex solar fans charge from the sun and run without the mains. The panel is in the box.</p><p>This is a sample article, to show how news looks.</p>",
    image: "/shop/deskfan.webp",
    published: true,
    publishedAt: "2026-12-12T09:00:00Z",
  },
];

export const faqs = [
  {
    q: "Are your products genuine?",
    a: "Yes. Every device and accessory we supply is authentic, sourced directly from leading global manufacturers and quality-checked before distribution.",
  },
  {
    q: "Which areas do you serve?",
    a: "We are based in Mogadishu, distribute across major Somali cities, and are expanding across East Africa.",
  },
  {
    q: "Do you offer after-sales support and spare parts?",
    a: "Yes. We provide genuine spare parts and after-sales support to keep devices running.",
  },
];
