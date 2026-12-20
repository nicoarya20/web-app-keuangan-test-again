import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Switch } from '../components/ui/switch';
import { Plus, TrendingUp, Trash2, CalendarIcon } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { useT } from '../context/LanguageContext';
import { AmountText } from '../components/AmountText';
import { useIdempotencyKey } from '../../lib/useIdempotencyKey';

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Side Hustle', 'Bonus', 'Investment', 'Other'];
const NO_WALLET = '__none__';

export const IncomePage: React.FC = () => {
  const { incomes, wallets, addIncome, deleteIncome } = useFinance();
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState({
    amount: '',
    category: 'Salary',
    date: format(new Date(), 'yyyy-MM-dd'),
    recurring: false,
    note: '',
    walletId: NO_WALLET,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const idem = useIdempotencyKey();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSubmitting) return;

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      toast.error(t.income.toast.invalidAmount);
      return;
    }

    setIsSubmitting(true);
    try {
      await addIncome({
        amount: parseFloat(formData.amount),
        category: formData.category,
        date: formData.date,
        recurring: formData.recurring,
        note: formData.note,
        walletId: formData.walletId === NO_WALLET ? null : formData.walletId,
      }, idem.getKey());
      idem.reset();

      setFormData({
        amount: '',
        category: 'Salary',
        date: format(new Date(), 'yyyy-MM-dd'),
        recurring: false,
        note: '',
        walletId: NO_WALLET,
      });
      setIsOpen(false);
      toast.success(t.income.toast.added);
    } catch {
      toast.error('Gagal menyimpan pemasukan. Coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteIncome(id);
      toast.success(t.income.toast.deleted);
    } catch {
      toast.error('Gagal menghapus pemasukan.');
    }
  };

  const totalIncome = incomes.reduce((sum, income) => sum + income.amount, 0);
  const monthlyRecurring = incomes
    .filter((income) => income.recurring)
    .reduce((sum, income) => sum + income.amount, 0);

  const walletMap = Object.fromEntries(wallets.map((w) => [w.id, w.name]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-foreground">{t.income.title}</h1>
          <p className="text-gray-500 dark:text-muted-foreground mt-1">{t.income.subtitle}</p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button className="bg-indigo-600 hover:bg-indigo-700 rounded-xl">
              <Plus className="w-4 h-4 mr-2" />
              {t.income.addIncome}
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle>{t.income.addNewIncome}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="amount">{t.income.amount}</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="1000000"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="rounded-xl"
                  required
                />
              </div>

              <div>
                <Label htmlFor="category">{t.income.category}</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData({ ...formData, category: value })}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INCOME_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {t.income.categories[cat] ?? cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="date">{t.income.date}</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="rounded-xl"
                  required
                />
              </div>

              {wallets.length > 0 && (
                <div>
                  <Label htmlFor="walletId">{t.income.addToWallet}</Label>
                  <Select
                    value={formData.walletId}
                    onValueChange={(value) => setFormData({ ...formData, walletId: value })}
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_WALLET}>{t.income.noWalletAddition}</SelectItem>
                      {wallets.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex items-center justify-between">
                <Label htmlFor="recurring">{t.income.recurring}</Label>
                <Switch
                  id="recurring"
                  checked={formData.recurring}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, recurring: checked })
                  }
                />
              </div>

              <div>
                <Label htmlFor="note">{t.income.note}</Label>
                <Input
                  id="note"
                  placeholder={t.income.notePlaceholder}
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  className="rounded-xl"
                />
              </div>

              <Button type="submit" disabled={isSubmitting} className="w-full bg-indigo-600 hover:bg-indigo-700 rounded-xl">
                {isSubmitting ? 'Menyimpan...' : t.income.addIncome}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-5 bg-white dark:bg-card rounded-2xl shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-muted-foreground">{t.income.totalIncome}</p>
              <AmountText
                amount={totalIncome}
                className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-foreground mt-1 break-words block"
              />
              <p className="text-xs text-gray-500 dark:text-muted-foreground mt-2">{t.income.allTime}</p>
            </div>
            <div className="w-10 h-10 bg-green-50 dark:bg-green-500/10 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
          </div>
        </Card>

        <Card className="p-5 bg-white dark:bg-card rounded-2xl shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-muted-foreground">{t.income.monthlyRecurring}</p>
              <AmountText
                amount={monthlyRecurring}
                className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-foreground mt-1 break-words block"
              />
              <p className="text-xs text-gray-500 dark:text-muted-foreground mt-2">{t.income.expectedMonthly}</p>
            </div>
            <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl flex items-center justify-center">
              <CalendarIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
          </div>
        </Card>
      </div>

      {/* Income List */}
      <Card className="p-6 bg-white dark:bg-card rounded-2xl shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-foreground mb-4">{t.income.allIncome}</h3>
        <div className="space-y-3">
          {incomes.length === 0 ? (
            <p className="text-center text-gray-400 dark:text-muted-foreground py-8">{t.income.noRecords}</p>
          ) : (
            incomes.map((income) => (
              <div
                key={income.id}
                className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-gray-50 dark:bg-muted/60 rounded-xl hover:bg-gray-100 dark:hover:bg-muted transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-50 dark:bg-green-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-gray-900 dark:text-foreground truncate">
                        {t.income.categories[income.category] ?? income.category}
                      </p>
                      {income.recurring && (
                        <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 text-xs rounded-full">
                          {t.income.recurringBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 dark:text-muted-foreground">
                      {format(parseISO(income.date), 'MMM dd, yyyy')}
                    </p>
                    {income.walletId && walletMap[income.walletId] && (
                      <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">{walletMap[income.walletId]}</p>
                    )}
                    {income.note && (
                      <p className="text-sm text-gray-600 dark:text-muted-foreground mt-1 truncate">{income.note}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <AmountText
                    amount={income.amount}
                    prefix="+"
                    className="text-lg sm:text-xl font-bold text-green-600 dark:text-green-400 whitespace-nowrap"
                  />
                  <button
                    onClick={() => handleDelete(income.id)}
                    className="p-2.5 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
                    aria-label="Delete income"
                  >
                    <Trash2 className="w-4 h-4 text-red-500 dark:text-red-400" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
};
