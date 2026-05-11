import { useState, useEffect } from "react";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://wdxsjlyhwnctcvzqijto.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndkeHNqbHlod25jdGN2enFpanRvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyODkwMzYsImV4cCI6MjA5Mzg2NTAzNn0.Szfra-cFVTXHuajW94KKmhsWx2x0EPIiI5IF0T8Yo2k";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const CATEGORIES = ["Limpieza hogar", "Limpieza autos", "Otro"];

function fmt(n) {
  return "$" + Number(n || 0).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Badge({ children, color }) {
  const colors = {
    green: { bg: "#d1fae5", text: "#065f46" },
    red: { bg: "#fee2e2", text: "#991b1b" },
    blue: { bg: "#dbeafe", text: "#1e40af" },
    orange: { bg: "#ffedd5", text: "#9a3412" },
    gray: { bg: "#f3f4f6", text: "#374151" },
  };
  const c = colors[color] || colors.gray;
  return (
    <span style={{ background: c.bg, color: c.text, borderRadius: 6, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>
      {children}
    </span>
  );
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("stock");
  const [showProductForm, setShowProductForm] = useState(false);
  const [showSaleForm, setShowSaleForm] = useState(false);
  const [showProviderForm, setShowProviderForm] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    const [{ data: prods }, { data: provs }, { data: salesData }] = await Promise.all([
      supabase.from("products").select("*").order("name"),
      supabase.from("providers").select("*").order("name"),
      supabase.from("sales").select("*, sale_items(*)").order("date", { ascending: false }),
    ]);
    setProducts(prods || []);
    setProviders(provs || []);
    setSales((salesData || []).map(s => ({
      ...s,
      items: (s.sale_items || []).map(i => ({
        productId: i.product_id,
        qty: i.qty,
        unitPrice: i.unit_price,
      }))
    })));
    setLoading(false);
  }

  function showToast(msg, type = "ok") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2500);
  }

  async function upsertProduct(p) {
    const payload = {
      name: p.name, category: p.category, provider: p.provider,
      cost: p.cost, price: p.price, stock: p.stock, min_stock: p.minStock,
    };
    if (editProduct) {
      await supabase.from("products").update(payload).eq("id", editProduct.id);
      showToast("Producto actualizado");
    } else {
      await supabase.from("products").insert(payload);
      showToast("Producto agregado");
    }
    setShowProductForm(false);
    setEditProduct(null);
    loadAll();
  }

  async function deleteProduct(id) {
    await supabase.from("products").delete().eq("id", id);
    showToast("Producto eliminado", "warn");
    loadAll();
  }

  async function registerSale(sale) {
    const { data: saleRow } = await supabase.from("sales").insert({
      client: sale.client, notes: sale.notes, total: sale.total, gain: sale.gain,
    }).select().single();

    if (saleRow) {
      const items = sale.items.map(i => ({
        sale_id: saleRow.id, product_id: i.productId, qty: i.qty, unit_price: i.unitPrice,
      }));
      await supabase.from("sale_items").insert(items);

      for (const item of sale.items) {
        const prod = products.find(p => p.id === item.productId);
        if (prod) {
          await supabase.from("products").update({ stock: (prod.stock || 0) - item.qty }).eq("id", prod.id);
        }
      }
    }
    setShowSaleForm(false);
    showToast("Venta registrada");
    loadAll();
  }

  async function addProvider(name) {
    await supabase.from("providers").insert({ name });
    setShowProviderForm(false);
    showToast("Proveedor agregado");
    loadAll();
  }

  async function deleteProvider(id) {
    await supabase.from("providers").delete().eq("id", id);
    showToast("Proveedor eliminado", "warn");
    loadAll();
  }

  const totalStock = products.reduce((a, p) => a + (p.stock || 0) * (p.cost || 0), 0);
  const totalSalesAmount = sales.reduce((a, s) => a + (s.total || 0), 0);
  const totalGain = sales.reduce((a, s) => a + (s.gain || 0), 0);
  const lowStock = products.filter(p => (p.stock || 0) <= (p.min_stock || 3) && p.stock > 0).length;
  const noStock = products.filter(p => (p.stock || 0) === 0).length;

  const TABS = [
    { id: "stock", label: "📦 Stock" },
    { id: "ventas", label: "🛒 Ventas" },
    { id: "rentabilidad", label: "📊 Rentabilidad" },
    { id: "proveedores", label: "🏭 Proveedores" },
  ];

  if (loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc", fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🧴</div>
        <div style={{ fontSize: 18, fontWeight: 700, color: "#1e293b" }}>Cargando tu sistema...</div>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <div style={{ background: "linear-gradient(135deg, #1e293b 0%, #0f4c75 100%)", color: "#fff", padding: "24px 32px 0" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
            <span style={{ fontSize: 28 }}>🧴</span>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.5 }}>LimpiaControl</div>
              <div style={{ fontSize: 13, opacity: 0.65 }}>Sistema de gestión para tu emprendimiento</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 4, marginTop: 20, flexWrap: "wrap" }}>
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                background: tab === t.id ? "#fff" : "transparent",
                color: tab === t.id ? "#0f4c75" : "rgba(255,255,255,0.75)",
                border: "none", borderRadius: "8px 8px 0 0",
                padding: "10px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer",
              }}>{t.label}</button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ background: "#fff", borderBottom: "1px solid #e2e8f0", padding: "14px 32px" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", display: "flex", gap: 32, flexWrap: "wrap" }}>
          <KPI label="Capital en stock" value={fmt(totalStock)} icon="💰" />
          <KPI label="Ventas totales" value={fmt(totalSalesAmount)} icon="🛒" />
          <KPI label="Ganancia total" value={fmt(totalGain)} icon="📈" color="#16a34a" />
          {lowStock > 0 && <KPI label="Stock bajo" value={`${lowStock} prod.`} icon="⚠️" color="#d97706" />}
          {noStock > 0 && <KPI label="Sin stock" value={`${noStock} prod.`} icon="🔴" color="#dc2626" />}
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 32px" }}>
        {tab === "stock" && <StockTab products={products} onAdd={() => { setEditProduct(null); setShowProductForm(true); }} onEdit={p => { setEditProduct(p); setShowProductForm(true); }} onDelete={deleteProduct} />}
        {tab === "ventas" && <VentasTab sales={sales} products={products} onSale={() => setShowSaleForm(true)} />}
        {tab === "rentabilidad" && <RentabilidadTab products={products} sales={sales} providers={providers} />}
        {tab === "proveedores" && <ProveedoresTab providers={providers} products={products} onAdd={() => setShowProviderForm(true)} onDelete={deleteProvider} />}
      </div>

      {showProductForm && (
        <Modal onClose={() => { setShowProductForm(false); setEditProduct(null); }}>
          <ProductForm providers={providers} initial={editProduct} onSave={upsertProduct} onCancel={() => { setShowProductForm(false); setEditProduct(null); }} />
        </Modal>
      )}
      {showSaleForm && (
        <Modal onClose={() => setShowSaleForm(false)}>
          <SaleForm products={products} onSave={registerSale} onCancel={() => setShowSaleForm(false)} />
        </Modal>
      )}
      {showProviderForm && (
        <Modal onClose={() => setShowProviderForm(false)}>
          <ProviderForm onSave={addProvider} onCancel={() => setShowProviderForm(false)} />
        </Modal>
      )}

      {toast && (
        <div style={{
          position: "fixed", bottom: 28, left: "50%", transform: "translateX(-50%)",
          background: toast.type === "warn" ? "#92400e" : "#1e293b",
          color: "#fff", borderRadius: 10, padding: "12px 24px", fontWeight: 600, fontSize: 15,
          boxShadow: "0 8px 32px rgba(0,0,0,0.18)", zIndex: 9999
        }}>{toast.msg}</div>
      )}
    </div>
  );
}

function KPI({ label, value, icon, color }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ fontSize: 20 }}>{icon}</span>
      <div>
        <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</div>
        <div style={{ fontSize: 18, fontWeight: 800, color: color || "#1e293b" }}>{value}</div>
      </div>
    </div>
  );
}

function Modal({ children, onClose }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(15,30,50,0.55)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div onClick={e => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, padding: 32, width: "100%", maxWidth: 480, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}>
        {children}
      </div>
    </div>
  );
}

function StockTab({ products, onAdd, onEdit, onDelete }) {
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("Todas");
  const filtered = products.filter(p => {
    return p.name.toLowerCase().includes(search.toLowerCase()) && (cat === "Todas" || p.category === cat);
  });
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#1e293b" }}>Productos en stock</h2>
        <Btn onClick={onAdd} primary>+ Agregar producto</Btn>
      </div>
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar producto..." style={{ border: "1.5px solid #e2e8f0", borderRadius: 8, padding: "9px 14px", fontSize: 14, flex: 1, minWidth: 180, outline: "none" }} />
        <select value={cat} onChange={e => setCat(e.target.value)} style={{ border: "1.5px solid #e2e8f0", borderRadius: 8, padding: "9px 14px", fontSize: 14, background: "#fff", cursor: "pointer" }}>
          <option>Todas</option>
          {CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>
      {filtered.length === 0 ? <Empty text="No hay productos. Agregá el primero." /> : (
        <div style={{ display: "grid", gap: 12 }}>
          {filtered.map(p => <ProductCard key={p.id} p={p} onEdit={onEdit} onDelete={onDelete} />)}
        </div>
      )}
    </div>
  );
}

function ProductCard({ p, onEdit, onDelete }) {
  const margin = p.price && p.cost ? ((p.price - p.cost) / p.price * 100).toFixed(1) : null;
  const stockStatus = p.stock === 0 ? "red" : p.stock <= (p.min_stock || 3) ? "orange" : "green";
  const stockLabel = p.stock === 0 ? "Sin stock" : p.stock <= (p.min_stock || 3) ? "Stock bajo" : "En stock";
  return (
    <div style={{ background: "#fff", border: "1.5px solid #e2e8f0", borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 160 }}>
        <div style={{ fontWeight: 700, fontSize: 16, color: "#1e293b" }}>{p.name}</div>
        <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{p.category} · {p.provider}</div>
      </div>
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
        <Stat label="Costo" value={fmt(p.cost)} />
        <Stat label="Precio venta" value={fmt(p.price)} highlight />
        {margin && <Stat label="Margen" value={`${margin}%`} color="#16a34a" />}
        <Stat label="Stock" value={`${p.stock || 0} un.`} />
        <Badge color={stockStatus}>{stockLabel}</Badge>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <Btn onClick={() => onEdit(p)} small>Editar</Btn>
        <Btn onClick={() => { if (confirm(`¿Eliminar ${p.name}?`)) onDelete(p.id); }} small danger>✕</Btn>
      </div>
    </div>
  );
}

function VentasTab({ sales, products, onSale }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#1e293b" }}>Historial de ventas</h2>
        <Btn onClick={onSale} primary>+ Registrar venta</Btn>
      </div>
      {sales.length === 0 ? <Empty text="Todavía no hay ventas registradas." /> : (
        <div style={{ display: "grid", gap: 12 }}>
          {sales.map(s => <SaleCard key={s.id} sale={s} products={products} />)}
        </div>
      )}
    </div>
  );
}

function SaleCard({ sale, products }) {
  const [open, setOpen] = useState(false);
  const date = new Date(sale.date).toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
  const gainPct = sale.total ? (sale.gain / sale.total * 100).toFixed(1) : 0;
  return (
    <div style={{ background: "#fff", border: "1.5px solid #e2e8f0", borderRadius: 12, overflow: "hidden" }}>
      <div onClick={() => setOpen(!open)} style={{ padding: "14px 20px", display: "flex", alignItems: "center", gap: 16, cursor: "pointer", flexWrap: "wrap" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, color: "#1e293b" }}>{sale.client || "Venta directa"}</div>
          <div style={{ fontSize: 12, color: "#64748b" }}>{date} · {sale.items?.length} producto(s)</div>
        </div>
        <Stat label="Total" value={fmt(sale.total)} highlight />
        <Stat label="Ganancia" value={fmt(sale.gain)} color="#16a34a" />
        <Stat label="Margen" value={`${gainPct}%`} />
        <span style={{ color: "#94a3b8", fontSize: 18 }}>{open ? "▲" : "▼"}</span>
      </div>
      {open && (
        <div style={{ borderTop: "1px solid #f1f5f9", padding: "12px 20px", background: "#f8fafc" }}>
          {sale.items?.map((item, i) => {
            const prod = products.find(p => p.id === item.productId);
            return (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "4px 0", color: "#475569" }}>
                <span>{prod?.name || "Producto eliminado"} × {item.qty}</span>
                <span>{fmt(item.unitPrice * item.qty)}</span>
              </div>
            );
          })}
          {sale.notes && <div style={{ marginTop: 8, fontSize: 13, color: "#94a3b8" }}>Nota: {sale.notes}</div>}
        </div>
      )}
    </div>
  );
}

function RentabilidadTab({ products, sales, providers }) {
  const prodStats = products.map(p => {
    const items = sales.flatMap(s => s.items || []).filter(i => i.productId === p.id);
    const unitsSold = items.reduce((a, i) => a + i.qty, 0);
    const revenue = items.reduce((a, i) => a + i.unitPrice * i.qty, 0);
    const gain = revenue - unitsSold * p.cost;
    const margin = revenue ? (gain / revenue * 100).toFixed(1) : 0;
    return { ...p, unitsSold, revenue, gain, margin };
  }).sort((a, b) => b.gain - a.gain);

  const provStats = providers.map(prov => {
    const prods = products.filter(p => p.provider === prov.name);
    const allItems = prods.flatMap(p => sales.flatMap(s => s.items || []).filter(i => i.productId === p.id).map(i => ({
      gain: (i.unitPrice - p.cost) * i.qty,
      revenue: i.unitPrice * i.qty,
    })));
    return { name: prov.name, gain: allItems.reduce((a, i) => a + i.gain, 0), revenue: allItems.reduce((a, i) => a + i.revenue, 0), products: prods.length };
  });

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div>
        <h2 style={{ margin: "0 0 16px", fontSize: 20, fontWeight: 800, color: "#1e293b" }}>Rentabilidad por producto</h2>
        {prodStats.length === 0 ? <Empty text="Agregá productos y ventas para ver la rentabilidad." /> : (
          <div style={{ display: "grid", gap: 10 }}>
            {prodStats.map(p => (
              <div key={p.id} style={{ background: "#fff", border: "1.5px solid #e2e8f0", borderRadius: 12, padding: "14px 20px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, color: "#1e293b" }}>{p.name}</div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>{p.category}</div>
                </div>
                <Stat label="Vendidas" value={p.unitsSold} />
                <Stat label="Ingresos" value={fmt(p.revenue)} highlight />
                <Stat label="Ganancia" value={fmt(p.gain)} color={p.gain >= 0 ? "#16a34a" : "#dc2626"} />
                <Stat label="Margen" value={`${p.margin}%`} color={p.margin >= 20 ? "#16a34a" : "#d97706"} />
              </div>
            ))}
          </div>
        )}
      </div>
      <div>
        <h2 style={{ margin: "0 0 16px", fontSize: 20, fontWeight: 800, color: "#1e293b" }}>Por proveedor</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {provStats.map(pv => (
            <div key={pv.name} style={{ background: "#fff", border: "1.5px solid #e2e8f0", borderRadius: 12, padding: 20 }}>
              <div style={{ fontWeight: 800, fontSize: 16, color: "#1e293b", marginBottom: 12 }}>🏭 {pv.name}</div>
              <div style={{ display: "flex", gap: 20 }}>
                <Stat label="Productos" value={pv.products} />
                <Stat label="Ingresos" value={fmt(pv.revenue)} highlight />
                <Stat label="Ganancia" value={fmt(pv.gain)} color="#16a34a" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProveedoresTab({ providers, products, onAdd, onDelete }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#1e293b" }}>Proveedores</h2>
        <Btn onClick={onAdd} primary>+ Agregar proveedor</Btn>
      </div>
      <div style={{ display: "grid", gap: 12 }}>
        {providers.map(prov => {
          const prods = products.filter(p => p.provider === prov.name);
          return (
            <div key={prov.id} style={{ background: "#fff", border: "1.5px solid #e2e8f0", borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", gap: 16 }}>
              <span style={{ fontSize: 28 }}>🏭</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 16, color: "#1e293b" }}>{prov.name}</div>
                <div style={{ fontSize: 13, color: "#64748b" }}>{prods.length} producto(s) asociado(s)</div>
                <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                  {prods.slice(0, 4).map(p => <Badge key={p.id} color="blue">{p.name}</Badge>)}
                  {prods.length > 4 && <Badge color="gray">+{prods.length - 4} más</Badge>}
                </div>
              </div>
              <Btn onClick={() => { if (confirm(`¿Eliminar ${prov.name}?`)) onDelete(prov.id); }} small danger>Eliminar</Btn>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProductForm({ providers, initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial ? {
    name: initial.name, category: initial.category, provider: initial.provider,
    cost: initial.cost, price: initial.price, stock: initial.stock, minStock: initial.min_stock,
  } : { name: "", category: CATEGORIES[0], provider: providers[0]?.name || "", cost: "", price: "", stock: "", minStock: 3 });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const margin = form.price && form.cost ? ((form.price - form.cost) / form.price * 100).toFixed(1) : null;
  const gain = form.price && form.cost ? (form.price - form.cost) : null;

  function submit() {
    if (!form.name || !form.cost || !form.price) return alert("Nombre, costo y precio son obligatorios.");
    onSave({ ...form, cost: +form.cost, price: +form.price, stock: +form.stock || 0, minStock: +form.minStock || 3 });
  }

  return (
    <div>
      <h3 style={{ margin: "0 0 20px", fontWeight: 800, color: "#1e293b" }}>{initial ? "Editar producto" : "Nuevo producto"}</h3>
      <Field label="Nombre del producto *">
        <input value={form.name} onChange={e => set("name", e.target.value)} style={inputStyle} placeholder="Ej: Limpiador multiuso 500ml" />
      </Field>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field label="Categoría">
          <select value={form.category} onChange={e => set("category", e.target.value)} style={inputStyle}>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Proveedor">
          <select value={form.provider} onChange={e => set("provider", e.target.value)} style={inputStyle}>
            {providers.map(p => <option key={p.id}>{p.name}</option>)}
          </select>
        </Field>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field label="Costo de compra *">
          <input type="number" value={form.cost} onChange={e => set("cost", e.target.value)} style={inputStyle} placeholder="0.00" min="0" />
        </Field>
        <Field label="Precio de venta *">
          <input type="number" value={form.price} onChange={e => set("price", e.target.value)} style={inputStyle} placeholder="0.00" min="0" />
        </Field>
      </div>
      {gain !== null && (
        <div style={{ background: gain >= 0 ? "#d1fae5" : "#fee2e2", borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontSize: 14, color: gain >= 0 ? "#065f46" : "#991b1b", fontWeight: 600 }}>
          Ganancia por unidad: {fmt(gain)} · Margen: {margin}%
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field label="Stock actual">
          <input type="number" value={form.stock} onChange={e => set("stock", e.target.value)} style={inputStyle} placeholder="0" min="0" />
        </Field>
        <Field label="Alerta stock mínimo">
          <input type="number" value={form.minStock} onChange={e => set("minStock", e.target.value)} style={inputStyle} min="0" />
        </Field>
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
        <Btn onClick={onCancel}>Cancelar</Btn>
        <Btn onClick={submit} primary>Guardar</Btn>
      </div>
    </div>
  );
}

function SaleForm({ products, onSave, onCancel }) {
  const [client, setClient] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([{ productId: products[0]?.id || "", qty: 1, unitPrice: products[0]?.price || "" }]);

  function setItem(i, k, v) {
    setItems(items => items.map((it, idx) => {
      if (idx !== i) return it;
      const updated = { ...it, [k]: v };
      if (k === "productId") {
        const prod = products.find(p => p.id === +v);
        updated.unitPrice = prod?.price || "";
      }
      return updated;
    }));
  }

  const total = items.reduce((a, it) => a + (+it.unitPrice || 0) * (+it.qty || 0), 0);
  const gain = items.reduce((a, it) => {
    const prod = products.find(p => p.id === +it.productId);
    if (!prod) return a;
    return a + ((+it.unitPrice || 0) - prod.cost) * (+it.qty || 0);
  }, 0);

  function submit() {
    if (items.some(it => !it.productId || !it.qty || !it.unitPrice)) return alert("Completá todos los campos.");
    onSave({ client, notes, items: items.map(it => ({ productId: +it.productId, qty: +it.qty, unitPrice: +it.unitPrice })), total, gain });
  }

  if (products.length === 0) return (
    <div>
      <h3 style={{ margin: "0 0 12px", fontWeight: 800 }}>Registrar venta</h3>
      <p style={{ color: "#64748b" }}>Primero agregá productos en la sección Stock.</p>
      <Btn onClick={onCancel}>Cerrar</Btn>
    </div>
  );

  return (
    <div>
      <h3 style={{ margin: "0 0 20px", fontWeight: 800, color: "#1e293b" }}>Registrar venta</h3>
      <Field label="Cliente (opcional)">
        <input value={client} onChange={e => setClient(e.target.value)} style={inputStyle} placeholder="Nombre del cliente" />
      </Field>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 600, fontSize: 13, color: "#475569", marginBottom: 8 }}>Productos vendidos</div>
        {items.map((it, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "2fr 80px 100px 32px", gap: 8, marginBottom: 8, alignItems: "center" }}>
            <select value={it.productId} onChange={e => setItem(i, "productId", e.target.value)} style={inputStyle}>
              {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input type="number" value={it.qty} onChange={e => setItem(i, "qty", e.target.value)} style={inputStyle} placeholder="Cant." min="1" />
            <input type="number" value={it.unitPrice} onChange={e => setItem(i, "unitPrice", e.target.value)} style={inputStyle} placeholder="Precio" min="0" />
            <button onClick={() => setItems(items.filter((_, idx) => idx !== i))} style={{ background: "#fee2e2", border: "none", borderRadius: 6, color: "#dc2626", fontWeight: 700, cursor: "pointer", height: 38 }}>✕</button>
          </div>
        ))}
        <button onClick={() => setItems(i => [...i, { productId: products[0]?.id || "", qty: 1, unitPrice: products[0]?.price || "" }])}
          style={{ background: "none", border: "1.5px dashed #cbd5e1", borderRadius: 8, padding: "7px 16px", color: "#64748b", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
          + Agregar otro producto
        </button>
      </div>
      <div style={{ background: "#f1f5f9", borderRadius: 10, padding: "12px 16px", marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "#475569" }}>
          <span>Total venta:</span><strong>{fmt(total)}</strong>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: gain >= 0 ? "#16a34a" : "#dc2626" }}>
          <span>Tu ganancia:</span><strong>{fmt(gain)}</strong>
        </div>
      </div>
      <Field label="Notas (opcional)">
        <input value={notes} onChange={e => setNotes(e.target.value)} style={inputStyle} placeholder="Cualquier detalle adicional" />
      </Field>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn onClick={onCancel}>Cancelar</Btn>
        <Btn onClick={submit} primary>Registrar venta</Btn>
      </div>
    </div>
  );
}

function ProviderForm({ onSave, onCancel }) {
  const [name, setName] = useState("");
  return (
    <div>
      <h3 style={{ margin: "0 0 20px", fontWeight: 800, color: "#1e293b" }}>Nuevo proveedor</h3>
      <Field label="Nombre del proveedor">
        <input value={name} onChange={e => setName(e.target.value)} style={inputStyle} placeholder="Ej: Distribuidora Pérez" />
      </Field>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn onClick={onCancel}>Cancelar</Btn>
        <Btn onClick={() => { if (name.trim()) onSave(name.trim()); }} primary>Agregar</Btn>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#475569", marginBottom: 5 }}>{label}</label>
      {children}
    </div>
  );
}

function Stat({ label, value, highlight, color }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 11, color: "#94a3b8", fontWeight: 600, textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 700, color: color || (highlight ? "#0f4c75" : "#1e293b") }}>{value}</div>
    </div>
  );
}

function Btn({ children, onClick, primary, small, danger }) {
  return (
    <button onClick={onClick} style={{
      background: danger ? "#fee2e2" : primary ? "#0f4c75" : "#f1f5f9",
      color: danger ? "#dc2626" : primary ? "#fff" : "#374151",
      border: "none", borderRadius: 8, padding: small ? "7px 14px" : "10px 20px",
      fontWeight: 700, fontSize: small ? 13 : 14, cursor: "pointer",
    }}>{children}</button>
  );
}

function Empty({ text }) {
  return (
    <div style={{ textAlign: "center", padding: "48px 0", color: "#94a3b8", fontSize: 15 }}>
      <div style={{ fontSize: 36, marginBottom: 10 }}>📭</div>
      {text}
    </div>
  );
}

const inputStyle = {
  width: "100%", border: "1.5px solid #e2e8f0", borderRadius: 8,
  padding: "9px 12px", fontSize: 14, boxSizing: "border-box", outline: "none", background: "#fff",
};