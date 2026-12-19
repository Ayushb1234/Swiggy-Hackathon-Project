import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle, ArrowUpRight, CheckCircle2, Clock3, Download, ExternalLink,
  Link2, LoaderCircle, MapPin, RefreshCw, ShieldCheck, ShoppingBag, Store,
  Unplug, Utensils, Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  downloadOrdersCsv, formatRupees, swiggyRequest,
  type SwiggyAddress, type SwiggyOrderDetail, type SwiggyOrderSummary,
  type SwiggyOrdersResponse, type SwiggyStatus,
} from '../lib/swiggyApi';

type AddressResponse = {
  addresses: SwiggyAddress[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number; hasMore: boolean };
  selectedAddressId: string | null;
  needsSelection: boolean;
  noSavedAddress: boolean;
};

type OrderDetailResponse = { order: SwiggyOrderDetail; source: 'swiggy-live' };
type Notice = { kind: 'success' | 'error' | 'info'; text: string };

function humanDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value || 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function SwiggyIntegrationPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState<SwiggyStatus | null>(null);
  const [addresses, setAddresses] = useState<SwiggyAddress[]>([]);
  const [addressPage, setAddressPage] = useState(1);
  const [addressPagination, setAddressPagination] = useState<AddressResponse['pagination'] | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [orders, setOrders] = useState<SwiggyOrderSummary[]>([]);
  const [activeOnly, setActiveOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [detail, setDetail] = useState<SwiggyOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [lastStatusMessage, setLastStatusMessage] = useState('');

  const loadAddresses = useCallback(async () => {
    if (!token) return;
    const result = await swiggyRequest<AddressResponse>(`/addresses?page=1`, { token });
    setAddresses(result.addresses);
    setAddressPage(1);
    setAddressPagination(result.pagination);
    setSelectedAddressId(result.selectedAddressId || '');
  }, [token]);

  const loadOrders = useCallback(async (nextActiveOnly = activeOnly) => {
    if (!token || !selectedAddressId) return;
    setOrdersLoading(true);
    // Clear an old error, but keep the success message that triggered this load.
    setNotice((current) => current?.kind === 'error' ? null : current);
    try {
      const result = await swiggyRequest<SwiggyOrdersResponse>(`/orders?activeOnly=${nextActiveOnly ? 'true' : 'false'}&orderCount=15`, { token });
      setOrders(result.orders);
      setLastStatusMessage(result.statusMessage || '');
    } catch (error) {
      setOrders([]);
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to load Swiggy orders.' });
    } finally {
      setOrdersLoading(false);
    }
  }, [activeOnly, selectedAddressId, token]);

  const refreshStatus = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const result = await swiggyRequest<SwiggyStatus>('/status', { token });
      setStatus(result);
      if (result.connected) await loadAddresses();
      else { setAddresses([]); setOrders([]); setSelectedAddressId(''); }
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to check Swiggy connection.' });
    } finally {
      setLoading(false);
    }
  }, [loadAddresses, token]);

  useEffect(() => { void refreshStatus(); }, [refreshStatus]);

  useEffect(() => {
    const connected = searchParams.get('connected');
    const error = searchParams.get('swiggy_error');
    if (connected === '1') setNotice({ kind: 'success', text: 'Swiggy account connected successfully. Choose your saved address to load order history.' });
    if (error) {
      const messages: Record<string, string> = {
        authorization_denied: 'Swiggy authorization was cancelled.',
        invalid_callback: 'The Swiggy callback was incomplete. Start the connection again.',
        state_expired: 'The security state expired. Start the connection again.',
        token_exchange_failed: 'Swiggy could not complete authorization. Check the callback allowlist and try again.',
      };
      setNotice({ kind: 'error', text: messages[error] || 'Swiggy connection failed.' });
    }
    if (connected || error) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (status?.connected && selectedAddressId) void loadOrders(activeOnly);
  }, [activeOnly, loadOrders, selectedAddressId, status?.connected]);

  const selectedAddress = useMemo(() => addresses.find((address) => address.id === selectedAddressId), [addresses, selectedAddressId]);

  async function beginConnect() {
    if (!token) return;
    setConnecting(true); setNotice(null);
    try {
      const result = await swiggyRequest<{ authorizationUrl: string }>('/connect/start', { method: 'POST', token, body: {} });
      window.location.assign(result.authorizationUrl);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not start Swiggy connection.' });
      setConnecting(false);
    }
  }

  async function chooseAddress(addressId: string) {
    if (!token || !addressId) return;
    setNotice(null);
    try {
      await swiggyRequest('/addresses/select', { method: 'POST', token, body: { addressId } });
      setSelectedAddressId(addressId);
      setStatus((current) => current ? { ...current, selectedAddressId: addressId } : current);
      setActiveOnly(false);
      setNotice({ kind: 'success', text: 'Address selected. Your order history will include orders across all saved Swiggy addresses.' });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not select that address.' });
    }
  }

  async function refreshAddresses() {
    setNotice(null);
    try {
      await loadAddresses();
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to refresh saved addresses.' });
    }
  }

  async function loadMoreAddresses() {
    if (!token || !addressPagination?.hasMore) return;
    const nextPage = addressPage + 1;
    try {
      const result = await swiggyRequest<AddressResponse>(`/addresses?page=${nextPage}`, { token });
      setAddresses((current) => [...current, ...result.addresses]);
      setAddressPage(nextPage);
      setAddressPagination(result.pagination);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to load more saved addresses.' });
    }
  }

  async function openOrder(orderId: string) {
    if (!token) return;
    setDetailLoading(true); setDetail(null);
    try {
      const result = await swiggyRequest<OrderDetailResponse>(`/orders/${encodeURIComponent(orderId)}`, { token });
      setDetail(result.order);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to load order details.' });
    } finally { setDetailLoading(false); }
  }

  async function disconnect() {
    if (!token || !window.confirm('Disconnect Swiggy from CampusLoop? Your saved Swiggy session will be revoked where supported.')) return;
    try {
      await swiggyRequest('/disconnect', { method: 'POST', token, body: {} });
      setStatus((current) => current ? { ...current, connected: false, selectedAddressId: null, analyticsConsent: false } : current);
      setAddresses([]); setOrders([]); setSelectedAddressId(''); setDetail(null);
      setNotice({ kind: 'success', text: 'Swiggy has been disconnected.' });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to disconnect Swiggy.' });
    }
  }

  async function changeConsent(enabled: boolean) {
    if (!token) return;
    setConsentBusy(true);
    try {
      await swiggyRequest('/contribution/consent', { method: 'PATCH', token, body: { enabled } });
      setStatus((current) => current ? { ...current, analyticsConsent: enabled } : current);
      setNotice({ kind: 'success', text: enabled ? 'Optional campus contribution enabled. Nothing syncs until you press Sync now.' : 'Consent revoked. Previously contributed signals have been deleted.' });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to update consent.' });
    } finally { setConsentBusy(false); }
  }

  async function syncContribution() {
    if (!token) return;
    setSyncBusy(true);
    try {
      const result = await swiggyRequest<{ ordersReviewed: number; newSignals: number; message: string }>('/contribution/sync', { method: 'POST', token, body: {} });
      setNotice({ kind: 'success', text: `${result.message} Orders reviewed: ${result.ordersReviewed}. New aggregated signals: ${result.newSignals}.` });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Campus contribution sync failed.' });
    } finally { setSyncBusy(false); }
  }

  return (
    <section className="swiggy-page page-container">
      <div className="swiggy-page-heading">
        <div><span className="eyebrow">ACCOUNT INTEGRATION</span><h1>Your Swiggy, <span>connected.</span></h1><p>See your own food order history inside CampusLoop. Your Swiggy credentials stay with Swiggy.</p></div>
        <div className="swiggy-brand-mark"><span className="swiggy-brand-dot" /><strong>Swiggy</strong><small>FOOD</small></div>
      </div>

      <div className="swiggy-trust-banner"><ShieldCheck size={19} /><div><strong>Secure sign-in through Swiggy</strong><p>CampusLoop never asks for your Swiggy password or OTP. You authorize on Swiggy's own page using OAuth.</p></div></div>

      {notice && <div className={`swiggy-notice ${notice.kind}`} role="status"><span>{notice.kind === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}</span><p>{notice.text}</p><button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)}>×</button></div>}

      {loading ? <div className="swiggy-loading"><LoaderCircle className="spin" size={24} /> Checking connection…</div> : !status?.connected ? (
        <div className="swiggy-connect-card">
          <div className="swiggy-connect-icon"><Link2 size={27} /></div>
          <div className="swiggy-connect-copy"><span className="eyebrow">PERSONAL ORDER DASHBOARD</span><h2>Bring your Swiggy orders into CampusLoop.</h2><p>Connect your own account to view recent orders, active orders and order details. Your history is private to your CampusLoop account.</p><ul><li><CheckCircle2 size={15} /> Your latest food orders, across saved addresses</li><li><CheckCircle2 size={15} /> Detailed item and charge breakdowns</li><li><CheckCircle2 size={15} /> Download your order list as CSV</li></ul>
            <button className="button button-primary swiggy-connect-cta" type="button" onClick={beginConnect} disabled={!status?.configured || connecting}>{connecting ? <LoaderCircle className="spin" size={17} /> : <Link2 size={17} />}{connecting ? 'Connecting…' : 'Connect my Swiggy account'}<ArrowUpRight size={16} /></button>
            {!status?.configured && <p className="swiggy-config-note"><AlertCircle size={14} /> Live access is not configured yet. The project needs Swiggy platform onboarding, a client ID, an allowlisted callback URL and a token-encryption key. See the Module 4 setup guide.</p>}
          </div>
          <div className="swiggy-connect-side"><div className="swiggy-side-icon"><ShoppingBag size={30} /></div><strong>One place for your food history</strong><span>Personal orders · Private by default</span><div className="swiggy-side-line" /><span className="swiggy-side-small">No fake orders. No demo history shown as live data.</span></div>
        </div>
      ) : (
        <>
          <div className="swiggy-connected-bar"><div className="swiggy-connected-status"><span className="connected-indicator" /><div><strong>Swiggy connected</strong><small>Authorized to view your Swiggy Food data</small></div></div><div className="swiggy-connected-actions"><button type="button" className="button button-outline" onClick={() => void refreshStatus()}><RefreshCw size={15} /> Refresh</button><button type="button" className="button button-danger-outline" onClick={() => void disconnect()}><Unplug size={15} /> Disconnect</button></div></div>

          <div className="swiggy-order-panel">
            <div className="swiggy-panel-heading"><div><span className="eyebrow">YOUR PERSONAL HISTORY</span><h2>My Swiggy orders</h2><p>Orders are retrieved live from your connected Swiggy account.</p></div><button type="button" className="button button-outline" disabled={!orders.length} onClick={() => downloadOrdersCsv(orders)}><Download size={15} /> Export CSV</button></div>

            <div className="swiggy-address-picker"><div className="swiggy-address-label"><MapPin size={17} /><div><strong>Saved delivery address</strong><small>Choose an address to resolve the food-order request. History itself spans all saved addresses.</small></div></div><select value={selectedAddressId} onChange={(event) => void chooseAddress(event.target.value)} aria-label="Select a saved Swiggy address"><option value="">Select a Swiggy address</option>{addresses.map((address) => <option key={address.id} value={address.id}>{address.addressCategory ? `${address.addressCategory} · ` : ''}{address.addressLine}</option>)}</select><button type="button" className="button button-quiet" onClick={() => void refreshAddresses()}><RefreshCw size={14} /> Refresh addresses</button></div>
            {addressPagination?.hasMore && <button className="swiggy-load-more" type="button" onClick={() => void loadMoreAddresses()}>Load more saved addresses</button>}
            {addresses.length === 0 && <div className="swiggy-empty"><MapPin size={24} /><strong>No saved Swiggy addresses found</strong><p>Add a delivery address in Swiggy, then refresh this section.</p></div>}

            {selectedAddress && <div className="swiggy-selected-address"><CheckCircle2 size={14} /> Using {selectedAddress.addressCategory || 'saved address'}: {selectedAddress.addressLine}</div>}
            {status.selectedAddressId && selectedAddressId && <div className="swiggy-history-note">Swiggy returns your latest orders across all saved addresses. The selected address is used only to resolve coordinates as required by Swiggy.</div>}

            <div className="swiggy-orders-toolbar"><div className="swiggy-tabs" role="tablist" aria-label="Order type"><button type="button" role="tab" aria-selected={!activeOnly} className={!activeOnly ? 'active' : ''} onClick={() => setActiveOnly(false)}>Recent orders</button><button type="button" role="tab" aria-selected={activeOnly} className={activeOnly ? 'active' : ''} onClick={() => setActiveOnly(true)}>Active orders</button></div><button className="button button-quiet" type="button" disabled={!selectedAddressId || ordersLoading} onClick={() => void loadOrders(activeOnly)}><RefreshCw size={14} /> Sync orders</button></div>

            {!selectedAddressId ? <div className="swiggy-empty"><MapPin size={24} /><strong>Choose your saved address first</strong><p>When multiple addresses exist, select the address you want CampusLoop to use for this request.</p></div> : ordersLoading ? <div className="swiggy-loading"><LoaderCircle className="spin" size={22} /> Fetching orders from Swiggy…</div> : orders.length === 0 ? <div className="swiggy-empty"><ShoppingBag size={24} /><strong>{activeOnly ? 'No active orders returned' : 'No recent orders returned'}</strong><p>{lastStatusMessage || 'Swiggy did not return any orders for this view.'}</p></div> : <div className="swiggy-orders-list">{orders.map((order) => <article className="swiggy-order-card" key={order.orderId}><div className="swiggy-order-icon"><Utensils size={19} /></div><div className="swiggy-order-main"><div className="swiggy-order-title"><strong>{order.restaurantName || 'Swiggy restaurant'}</strong><span className={order.isActiveOrder ? 'order-status active' : 'order-status'}>{order.orderDeliveryStatus || order.orderStatus}</span></div><p>{order.orderedItems || 'Items details available in order view'}</p><div className="swiggy-order-meta"><span><Clock3 size={13} /> {humanDate(order.orderedTime)}</span>{order.restaurantAreaName && <span><Store size={13} /> {order.restaurantAreaName}</span>}</div></div><div className="swiggy-order-end"><strong>{formatRupees(order.orderTotal)}</strong><button type="button" onClick={() => void openOrder(order.orderId)}>View details <ArrowUpRight size={14} /></button></div></article>)}</div>}
          </div>

          <div className="swiggy-contribution-card"><div className="swiggy-contribution-heading"><div className="swiggy-contribution-icon"><Utensils size={20} /></div><div><span className="eyebrow">OPTIONAL · YOUR CHOICE</span><h3>Contribute to campus food insights</h3><p>Help your campus discover popular dishes by sharing minimal, pseudonymous food signals.</p></div></div><div className="swiggy-consent-row"><div><strong>{status.analyticsConsent ? 'Contribution is enabled' : 'Contribution is off'}</strong><small>Nothing is synced automatically. You choose when to sync and can revoke consent at any time.</small></div><label className="swiggy-toggle"><input type="checkbox" checked={status.analyticsConsent} disabled={consentBusy} onChange={(event) => void changeConsent(event.target.checked)} /><span /></label></div>{status.analyticsConsent && <div className="swiggy-sync-row"><p>On manual sync, CampusLoop keeps only pseudonymous dish and restaurant names, quantity, meal period and day-level date. Raw order IDs, payment details, addresses, phone numbers and order totals are not retained.</p><button type="button" className="button button-primary" disabled={syncBusy || !selectedAddressId} onClick={() => void syncContribution()}>{syncBusy ? <LoaderCircle className="spin" size={15} /> : <RefreshCw size={15} />}{syncBusy ? 'Syncing…' : 'Sync my contribution now'}</button></div>}</div>
        </>
      )}

      {detailLoading && <div className="swiggy-modal-backdrop"><div className="swiggy-modal swiggy-modal-loading"><LoaderCircle className="spin" size={28} /> Loading order details…</div></div>}
      {detail && <div className="swiggy-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}><section className="swiggy-modal" role="dialog" aria-modal="true" aria-labelledby="swiggy-order-detail-title"><div className="swiggy-modal-heading"><div><span className="eyebrow">ORDER DETAILS</span><h2 id="swiggy-order-detail-title">{detail.restaurant_name || 'Your order'}</h2><p>Order #{detail.order_id}</p></div><button type="button" aria-label="Close order details" onClick={() => setDetail(null)}>×</button></div><div className="swiggy-detail-meta"><span><Clock3 size={14} /> {humanDate(detail.order_time || '')}</span><span className="order-status">{detail.post_status || detail.order_status || 'Status unavailable'}</span></div><h3>Items</h3><div className="swiggy-detail-items">{(detail.order_items || []).map((item, index) => <div key={`${item.item_id || item.name}-${index}`}><div><strong>{item.name}</strong><small>Qty {item.quantity}{item.variants?.length ? ` · ${item.variants.map((variant) => variant.name).join(', ')}` : ''}{item.addons?.length ? ` · ${item.addons.map((addon) => addon.name).join(', ')}` : ''}</small></div><span>{formatRupees(item.final_price || item.total || item.subtotal || item.base_price)}</span></div>)}</div><div className="swiggy-charge-list">{detail.item_total !== undefined && <div><span>Item total</span><strong>{formatRupees(detail.item_total)}</strong></div>}{detail.order_delivery_charge !== undefined && <div><span>Delivery charge</span><strong>{formatRupees(detail.order_delivery_charge)}</strong></div>}{detail.order_tax !== undefined && <div><span>Tax</span><strong>{formatRupees(detail.order_tax)}</strong></div>}{detail.order_discount !== undefined && <div><span>Discount</span><strong>−{formatRupees(detail.order_discount)}</strong></div>}<div className="swiggy-grand-total"><span>Order total</span><strong>{formatRupees(detail.order_total)}</strong></div></div>{detail.payment_method && <p className="swiggy-payment-info"><Wallet size={14} /> Payment method: {detail.payment_method}</p>}{detail.delivery_address?.address && <p className="swiggy-delivery-info"><MapPin size={14} /> Delivered to: {detail.delivery_address.address}</p>}<p className="swiggy-private-note"><ShieldCheck size={14} /> These details are visible only in your signed-in CampusLoop account.</p></section></div>}

      <p className="swiggy-footer-note"><ExternalLink size={13} /> CampusLoop is an independent campus discovery product and is not the official Swiggy application. Swiggy data appears only after the user authorizes access.</p>
    </section>
  );
}
