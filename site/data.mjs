// Facts about the two flats. Change a number here, run `node site/build.mjs`, commit.
// Prices and minimum nights must match functions/_lib/booking.js.
export const SITE = "https://komohaven.pages.dev";
export const CONTACT = { phone: "+306932647201", phoneNice: "+30 693 264 7201", wa: "306932647201", email: "rodipasx@gmail.com" };
export const CHECKED = "2026-12-21"; // day the scores and Booking prices below were read

export const FLATS = {
  "blue-dream": {
    name: "Blue Dream", ama: "00001510482", rate: 40, min: 2, m2: 42, booking: 53,
    street: { en: "10 Vyronos St", el: "Βύρωνος 10" }, geo: [41.1160754, 25.3999795],
    map: "https://maps.app.goo.gl/4yh65CaNSKpPbDjH8",
    scores: { booking: ["8.8", 20], airbnb: ["4.58", 40] },
    links: { booking: "https://www.booking.com/hotel/gr/blue-dream-komotini.html", airbnb: "https://www.airbnb.com/rooms/612350838033990723" },
    photos: ["living", "bed", "kitchen", "wall", "bath"],
    inside: ["dbl", "sofabed", "kitchenBD", "coffee", "washer", "bathtub", "wifi", "tv", "ac", "desk", "hair", "parking"],
    rules: ["checkin", "checkout", "min", "nosmoke", "nopets", "noparty", "kidsok"],
  },
  "studio-9": {
    name: "Studio 9", ama: "00002442691", rate: 30, min: 3, m2: 24, booking: 42,
    street: { en: "9 Lochagou Diamanti St", el: "Λοχαγού Διαμαντή 9" }, geo: [41.1129128, 25.4085464],
    map: "https://maps.app.goo.gl/UnqJnzg1pjv87f8z8",
    scores: { booking: ["7.7", 7], airbnb: ["4.59", 22] },
    links: { booking: "https://www.booking.com/hotel/gr/studio-9-komotini.html", airbnb: "https://www.airbnb.com/rooms/1084644018640083018" },
    photos: ["bed", "kitchen", "room", "bath"],
    inside: ["dblnew", "kitchenS9", "washer", "bathtub", "wifi", "tv", "ac", "table", "parking"],
    rules: ["checkin", "checkout", "min", "nosmoke", "nopets", "noparty", "nokids"],
  },
};
export const NEAR = "university-hospital"; // the page for university and hospital visitors, same address in every language
// metres on foot or by road. First five from the Booking.com listings; uni and hospital from OpenStreetMap walking routes, 2026-12-29.
// uni = the buildings in town at Panagi Tsaldari 1, not the campus outside town.
// hospital = the Sismanogleio. A new hospital is due in late 2027: when it opens, change these two numbers and hosP in strings.mjs.
export const PLACES = [
  ["square", 550, 800], ["bus", 400, 650], ["train", 850, 1500], ["museum", 50, 1200], ["park", 650, 550], ["uni", 350, 1000], ["hospital", 1400, 450],
];
