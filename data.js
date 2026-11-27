/* Emberleaf shared data — read by the site (script.js) and the admin panel (admin.js).
   Everything is stored in this browser's localStorage; defaults are used until the admin saves changes. */
window.EmberData = (() => {
  const DEFAULT_PRODUCTS = [
    // blend jars (100 g)
    { id: 'golden-hour', cat: 'jar', name: 'Golden Hour', desc: 'Rose, black tea and green cardamom. Soft, floral, honeyed.', price: 2400, kind: 'jar', color: 'cream', ing: ['rose', 'cardamom'], stock: 40, visible: true },
    { id: 'hearthfire', cat: 'jar', name: 'Hearthfire', desc: 'Black tea, cassia and orange peel. Warm, spiced, bold.', price: 2200, kind: 'jar', color: 'terracotta', ing: ['cassia', 'orange-peel'], stock: 40, visible: true },
    { id: 'amber-dusk', cat: 'jar', name: 'Amber Dusk', desc: 'Orange peel, amber resin and rose. Glowing and mellow.', price: 2600, kind: 'jar', color: 'amber', ing: ['resin', 'orange-peel'], stock: 40, visible: true },
    { id: 'kahwa-ember', cat: 'jar', name: 'Kahwa Ember', desc: 'Green tea, cardamom, cassia and a few saffron threads.', price: 2800, kind: 'jar', color: 'amber', ing: ['cardamom', 'cassia'], stock: 40, visible: true },
    { id: 'rose-chai', cat: 'jar', name: 'Rose Doodh Chai', desc: 'Strong CTC with rose and cardamom — made for milk.', price: 2100, kind: 'jar', color: 'terracotta', ing: ['rose', 'black-tea'], stock: 40, visible: true },
    { id: 'moonlit-peel', cat: 'jar', name: 'Moonlit Peel', desc: 'Caffeine-free rooibos with orange peel and rose. Sleepy and sweet.', price: 2300, kind: 'jar', color: 'cream', ing: ['orange-peel', 'rose'], stock: 40, visible: true },
    // refill pouches
    { id: 'refill-golden', cat: 'pouch', name: 'Golden Hour Refill', desc: '250 g compostable pouch to top up your jar.', price: 4200, kind: 'pouch', ing: ['rose', 'cardamom'], stock: 40, visible: true },
    { id: 'refill-hearth', cat: 'pouch', name: 'Hearthfire Refill', desc: '250 g pouch — our most reordered blend.', price: 3900, kind: 'pouch', ing: ['cassia', 'orange-peel'], stock: 40, visible: true },
    { id: 'refill-amber', cat: 'pouch', name: 'Amber Dusk Refill', desc: '250 g pouch of glowing, mellow evening tea.', price: 4500, kind: 'pouch', ing: ['resin', 'rose'], stock: 40, visible: true },
    { id: 'assam-loose', cat: 'pouch', name: 'Assam Second Flush', desc: 'Pure malty black tea, 250 g. The base of every blend.', price: 2600, kind: 'pouch', ing: ['black-tea', 'black-tea'], stock: 40, visible: true },
    // tins
    { id: 'tins', cat: 'tin', name: 'Travel Tins', desc: 'Three 30 g tins — one of each blend — for the road.', price: 1800, kind: 'tin', ing: ['black-tea', 'cardamom'], stock: 40, visible: true },
    { id: 'office-tin', cat: 'tin', name: 'Desk Tin', desc: 'A 75 g Hearthfire tin with a built-in scoop.', price: 1600, kind: 'tin1', ing: ['cassia', 'black-tea'], stock: 40, visible: true },
    { id: 'spice', cat: 'tin', name: 'Spice Pantry Tin', desc: 'Whole cassia, cardamom and dried peel for your own chai.', price: 1500, kind: 'tin', ing: ['cassia', 'cardamom'], stock: 40, visible: true },
    // single spices (50 g)
    { id: 'sp-cardamom', cat: 'spice', name: 'Green Cardamom', desc: 'Plump Idukki pods, 50 g. Crush just before brewing.', price: 1400, kind: 'spice', ing: ['cardamom', 'cardamom'], stock: 40, visible: true },
    { id: 'sp-cassia', cat: 'spice', name: 'Cassia Bark', desc: 'Guangxi cassia sticks, 50 g. Sweet heat for chai.', price: 700, kind: 'spice', ing: ['cassia', 'cassia'], stock: 40, visible: true },
    { id: 'sp-rose', cat: 'spice', name: 'Dried Rose Buds', desc: 'Kannauj damask buds, 30 g. For tea, kheer and baking.', price: 950, kind: 'spice', ing: ['rose', 'rose'], stock: 40, visible: true },
    { id: 'sp-peel', cat: 'spice', name: 'Kinnow Peel', desc: 'Sun-dried Sargodha peel, 50 g. Bright and bittersweet.', price: 600, kind: 'spice', ing: ['orange-peel', 'orange-peel'], stock: 40, visible: true },
    { id: 'sp-resin', cat: 'spice', name: 'Amber Resin Tears', desc: 'Dhofari frankincense, 30 g. A pinch per pot.', price: 1800, kind: 'spice', ing: ['resin', 'resin'], stock: 40, visible: true },
    // gift sets
    { id: 'trio', cat: 'set', name: 'The Autumn Trio', desc: 'All three jars in a gift box with a brass scoop.', price: 6500, kind: 'set', ing: ['rose', 'cassia'], stock: 40, visible: true },
    { id: 'chai-kit', cat: 'set', name: 'Chai Ritual Kit', desc: 'Hearthfire jar, spice tin and a brass strainer.', price: 4800, kind: 'kit', ing: ['cassia', 'cardamom'], stock: 40, visible: true },
    { id: 'discovery', cat: 'set', name: 'Discovery Box', desc: 'Six 15 g samplers of every blend and spice.', price: 2900, kind: 'tin', ing: ['rose', 'resin'], stock: 40, visible: true }
  ];
  const DEFAULT_STORES = [
    { name: 'Clifton Tea Room', city: 'Karachi', address: 'Block 4, Clifton, Karachi', hours: 'Daily 10am – 10pm' },
    { name: 'Gulberg Tea Room', city: 'Lahore', address: 'MM Alam Road, Gulberg III, Lahore', hours: 'Daily 11am – 11pm' },
    { name: 'F-7 Tea Room', city: 'Islamabad', address: 'Jinnah Super, F-7 Markaz, Islamabad', hours: 'Daily 10am – 10pm' },
    { name: 'University Town Tea Room', city: 'Peshawar', address: 'Arbab Road, University Town, Peshawar', hours: 'Mon–Sat 11am – 9pm' }
  ];
  const DEFAULT_SETTINGS = { freeDelivery: 5000, email: 'hello@emberleaf.example', phone: '+92 300 0000000', announcement: '' };
  const K = { products: 'emberleaf-products', stores: 'emberleaf-stores', settings: 'emberleaf-settings', orders: 'emberleaf-orders' };
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const clone = v => JSON.parse(JSON.stringify(v));
  return {
    CATEGORIES: { jar: 'Blend jars', pouch: 'Refill pouches', tin: 'Tins', spice: 'Spices', set: 'Gift sets' },
    INGREDIENTS: ['rose', 'black-tea', 'orange-peel', 'cassia', 'resin', 'cardamom'],
    products: () => read(K.products, clone(DEFAULT_PRODUCTS)),
    saveProducts: v => write(K.products, v),
    stores: () => read(K.stores, clone(DEFAULT_STORES)),
    saveStores: v => write(K.stores, v),
    settings: () => ({ ...DEFAULT_SETTINGS, ...read(K.settings, {}) }),
    saveSettings: v => write(K.settings, v),
    orders: () => read(K.orders, []),
    saveOrders: v => write(K.orders, v),
    addOrder(o) { const all = this.orders(); const n = all.reduce((m, x) => Math.max(m, +x.id.split('-')[1] || 1000), 1000) + 1; o.id = 'EL-' + n; all.unshift(o); write(K.orders, all); return o; },
    exportAll() { return { products: this.products(), stores: this.stores(), settings: this.settings(), orders: this.orders() }; },
    importAll(d) { if (d.products) write(K.products, d.products); if (d.stores) write(K.stores, d.stores); if (d.settings) write(K.settings, d.settings); if (d.orders) write(K.orders, d.orders); },
    reset() { Object.values(K).forEach(k => { try { localStorage.removeItem(k); } catch { } }); }
  };
})();
