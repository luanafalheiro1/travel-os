import { Check, Clock3 } from 'lucide-react';
import { updateTrip } from '../lib/store';
import { norm, uid } from '../lib/util';
import { parseAmount } from '../pages/Spend';
import { useToast } from '../App';
import type { Expense, Stay, Trip } from '../types';

/** Acha o gasto da hospedagem no Financeiro (ligado, mesma data de entrada ou mesmo nome). */
export function stayExpense(t: Trip, s: Stay): Expense | undefined {
  const ex = (t.finance?.expenses || []).filter(e => e.cat === 'hospedagem');
  const w = norm(s.name).split(' ').filter(x => x.length > 3);
  return ex.find(e => e.stay === s.id) || ex.find(e => !e.stay && e.date === s.checkin) || ex.find(e => !e.stay && w.some(x => norm(e.name).includes(x)));
}

/** Etiqueta da hospedagem: A reservar → Esperando pagamento → Pago (e o Financeiro acompanha). */
export default function StayPay({ t, s }: { t: Trip; s: Stay }) {
  const toast = useToast();
  if (!s.booked) return <span className="tag warn">A reservar</span>;
  // sem marcação no app, vale o que está no Financeiro (a planilha marca de verde o que foi pago)
  const paid = s.paid ?? stayExpense(t, s)?.status === 'pago';
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const v = !paid; let msg = '';
    updateTrip(t.id, tr => {
      const st = tr.stays.find(x => x.id === s.id); if (!st) return;
      st.paid = v;
      tr.finance = tr.finance || { expenses: [], fx: [] };
      let ex = stayExpense(tr, st);
      if (!ex && v) {
        const val = parseAmount(st.info.find(([k]) => /valor|pre[çc]o|total/i.test(k))?.[1] || '');
        if (val) { ex = { id: uid(), cat: 'hospedagem', name: st.name, value: val.value, currency: val.currency, date: st.checkin, status: 'pago', city: st.city }; tr.finance.expenses.push(ex); msg = 'Lançado como pago no Financeiro.'; }
        else msg = 'Marcado como pago. Não achei o valor: lance no Financeiro.';
      }
      if (ex) { ex.stay = st.id; ex.status = v ? 'pago' : 'previsto'; ex.manualPaid = v || undefined; msg = msg || (v ? 'Pago. O Financeiro já desconta.' : 'Voltou para esperando pagamento.'); }
    });
    if (msg) toast(msg);
  };
  return paid
    ? <button className="tag ok tag-btn" onClick={toggle} title="Toque para voltar a esperando pagamento"><Check size={13} />Pago</button>
    : <button className="tag tag-wait tag-btn" onClick={toggle} title="Toque quando pagarem"><Clock3 size={13} />Esperando pagamento</button>;
}
