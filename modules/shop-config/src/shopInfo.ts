// shop-config — fill in all {PLACEHOLDER} values for your business before use.
export const shopInfo = {
  name: "{SHOP_NAME}",               // e.g. "Acme Auto Repair"
  owner: "{OWNER_NAME}",             // e.g. "Jane Smith"
  tagline: "{TAGLINE}",              // e.g. "Honest work, fair prices."
  description: "{DESCRIPTION}",     // 1-2 sentence business description
  phone: "{PHONE}",                  // e.g. "(555) 123-4567"
  address: "{STREET_ADDRESS}",       // e.g. "123 Main St"
  city: "{CITY}",
  state: "{STATE}",                  // 2-letter abbreviation
  zip: "{ZIP}",
  get fullAddress() {
    return `${this.address}, ${this.city}, ${this.state} ${this.zip}`;
  },
  hours: {
    weekdays: "{WEEKDAY_HOURS}",     // e.g. "Mon–Fri: 8:00 AM – 6:00 PM"
    sunday: "{SUNDAY_HOURS}",        // e.g. "Closed" or "10 AM – 4 PM"
    summary: "{HOURS_SUMMARY}",      // e.g. "Mon–Fri · 8 AM – 6 PM"
  },
  rating: "{RATING}",                // e.g. "4.8"
  reviewCount: "{REVIEW_COUNT}",     // e.g. "142"
  yearsInBusiness: "{YEARS}",        // e.g. "10"
  services: [
    // {SERVICES} — list your service offerings
    "{SERVICE_1}",
    "{SERVICE_2}",
    "{SERVICE_3}",
  ],
  about: "{ABOUT}",                  // Longer business bio paragraph
  googleMapsUrl: "{GOOGLE_MAPS_URL}", // Paste Google Maps share link
  serviceArea: "{SERVICE_AREA}",     // e.g. "Springfield and surrounding towns"
};

export type ShopInfo = typeof shopInfo;
