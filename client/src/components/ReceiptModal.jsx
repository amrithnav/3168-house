import React from 'react';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import { formatDateTime, formatKhrDirect, formatUsd } from '../lib/api';
import { useApp } from '../context/AppContext';

export default function ReceiptModal({ sale, items = [], onClose }) {
  const { settings } = useApp();
  if (!sale) return null;

  const receiptItems = items.length > 0 ? items : sale.items || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-stone-200">
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-stone-200 bg-stone-50">
          <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
            <CheckCircle2 className="w-4 h-4" />
            <span>Receipt Ready — {sale.receipt_no}</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200/70 hover:text-stone-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable 80mm Thermal Receipt Area */}
        <div className="p-6 max-h-[70vh] overflow-y-auto bg-stone-50/40">
          <div
            id="printable-receipt"
            className="bg-white border border-dashed border-stone-300 rounded-xl p-5 font-mono text-xs text-stone-900 shadow-xs"
          >
            <div className="text-center border-b border-dashed border-stone-300 pb-3 mb-3">
              <div className="text-base font-bold tracking-wider uppercase">{settings.store_name}</div>
              <div className="font-khmer text-[11px] text-stone-600 mt-0.5">{settings.store_subtitle_km}</div>
              <div className="text-[11px] text-stone-600 mt-1">Telegram / Tel: {settings.telegram}</div>
              <div className="text-[10px] text-stone-500">{settings.address}</div>
            </div>

            <div className="space-y-1 text-[11px] border-b border-dashed border-stone-300 pb-3 mb-3">
              <div className="flex justify-between">
                <span className="text-stone-500">Receipt:</span>
                <span className="font-bold">{sale.receipt_no}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Date:</span>
                <span>{formatDateTime(sale.created_at)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Channel:</span>
                <span>{sale.channel} • {sale.payment_method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Customer:</span>
                <span className="truncate max-w-[180px]">{sale.customer_name}</span>
              </div>
              {sale.customer_phone && (
                <div className="flex justify-between">
                  <span className="text-stone-500">Phone:</span>
                  <span>{sale.customer_phone}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-stone-500">Cashier:</span>
                <span>{sale.cashier_name}</span>
              </div>
            </div>

            <div className="border-b border-dashed border-stone-300 pb-3 mb-3 space-y-2">
              <div className="flex justify-between font-bold text-[10px] uppercase text-stone-500">
                <span>Item</span>
                <span>Total</span>
              </div>
              {receiptItems.map((it, idx) => (
                <div key={idx} className="space-y-0.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium leading-tight">
                      {it.product_name}
                      {it.variant ? ` (${it.variant})` : ''}
                    </span>
                    <span className="font-semibold shrink-0">{formatUsd(it.line_total_usd)}</span>
                  </div>
                  <div className="text-[10px] text-stone-500">
                    {it.qty} × {formatUsd(it.unit_price_usd)} • {it.sku}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-stone-600">Subtotal:</span>
                <span>{formatUsd(sale.subtotal_usd)}</span>
              </div>
              {Number(sale.discount_usd) > 0 && (
                <div className="flex justify-between text-rose-700">
                  <span>Discount:</span>
                  <span>-{formatUsd(sale.discount_usd)}</span>
                </div>
              )}
              {Number(sale.tax_usd) > 0 && (
                <div className="flex justify-between">
                  <span className="text-stone-600">Tax:</span>
                  <span>{formatUsd(sale.tax_usd)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-stone-200">
                <span>TOTAL (USD):</span>
                <span>{formatUsd(sale.total_usd)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-stone-700">
                <span>TOTAL (KHR):</span>
                <span>{formatKhrDirect(sale.total_khr)}</span>
              </div>
              <div className="text-[10px] text-stone-400 text-right">
                Rate: $1 = {Number(sale.exchange_rate || 4100).toLocaleString()} ៛
              </div>

              {sale.payment_method === 'CASH' && (
                <div className="pt-2 mt-2 border-t border-dashed border-stone-200 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-stone-600">Tendered:</span>
                    <span>{formatUsd(sale.amount_tendered_usd)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-emerald-700">
                    <span>Change:</span>
                    <span>
                      {formatUsd(sale.change_usd)} (
                      {Math.round((Number(sale.change_usd) || 0) * (Number(sale.exchange_rate) || 4100)).toLocaleString()} ៛)
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-dashed border-stone-300 text-center text-[10px] text-stone-500">
              {settings.receipt_footer}
            </div>
          </div>
        </div>

        <div className="no-print px-5 py-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-end gap-2.5">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-stone-700 hover:bg-stone-200/70 transition"
          >
            Close
          </button>
          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#1C1917] text-white hover:bg-stone-800 flex items-center gap-2 shadow-xs transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
