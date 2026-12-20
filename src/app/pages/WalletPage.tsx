import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Plus, Wallet as WalletIcon, Trash2, TrendingUp, TrendingDown, ChevronDown, ChevronUp, ArrowLeftRight } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { PageTransition } from '../components/PageTransition';
import { useT } from '../context/LanguageContext';
import { AmountText } from '../components/AmountText';
import { useBalanceVisibility } from '../context/BalanceVisibilityContext';
import { useIdempotencyKey } from '../../lib/useIdempotencyKey';

const WALLET_TYPES = ['cash', 'ewallet', 'bank'] as const;
const WALLET_ICONS: Record<string, string> = { cash: '💰', ewallet: '📱', bank: '🏦' };
const WALLET_COLORS: Record<string, string> = {
  cash: 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30',
  ewallet: 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30',
  bank: 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30',
};

export const WalletPage: React.FC = () => {
  const { wallets, addWallet, deleteWallet, addWalletTransaction, deleteWalletTransaction, transferBetweenWallets } = useFinance();
  const t = useT();
  const { formatAmount } = useBalanceVisibility();
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [isTxOpen, setIsTxOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [transferForm, setTransferForm] = useState({
    fromWalletId: '',
    toWalletId: '',
    amount: '',
    note: '',
    date: format(new Date(), 'yyyy-MM-dd'),
  });
  const [expandedWallets, setExpandedWallets] = useState<Set<string>>(new Set());

  const [walletForm, setWalletForm] = useState({
    name: '',
    walletType: 'cash' as 'cash' | 'ewallet' | 'bank',
    initialBalance: '',
  });

  const [txForm, setTxForm] = useState({
    type: 'expense' as 'topup' | 'expense',
    amount: '',
    note: '',
    date: format(new Date(), 'yyyy-MM-dd'),
  });

  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [topUpTargetId, setTopUpTargetId] = useState<string>('');
  const [topUpForm, setTopUpForm] = useState({
    sourceWalletId: '',
    amount: '',
    note: '',
    date: format(new Date(), 'yyyy-MM-dd'),
  });

  // Guard anti double-submit per aksi (dompet baru / transaksi / top up / transfer)
  const [submittingWallet, setSubmittingWallet] = useState(false);
  const [submittingTx, setSubmittingTx] = useState(false);
  const [submittingTopUp, setSubmittingTopUp] = useState(false);
  const [submittingTransfer, setSubmittingTransfer] = useState(false);
  const walletIdem = useIdempotencyKey();
  const txIdem = useIdempotencyKey();
  const topUpIdem = useIdempotencyKey();
  const transferIdem = useIdempotencyKey();

  const totalBalance = wallets.reduce((sum, w) => sum + w.currentBalance, 0);

  const handleAddWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingWallet) return;
    if (!walletForm.name || !walletForm.initialBalance) {
      toast.error(t.wallet.toast.fillAllFields);
      return;
    }
    const amount = parseFloat(walletForm.initialBalance);
    if (amount < 0) {
      toast.error(t.wallet.toast.invalidAmount);
      return;
    }

    setSubmittingWallet(true);
    try {
      await addWallet({
        name: walletForm.name,
        walletType: walletForm.walletType,
        initialBalance: amount,
      }, walletIdem.getKey());
      walletIdem.reset();

      const addedName = walletForm.name;
      setWalletForm({ name: '', walletType: 'cash', initialBalance: '' });
      setIsWalletOpen(false);
      toast.success(t.wallet.toast.walletAdded(addedName));
    } catch {
      toast.error('Gagal menambah dompet. Coba lagi.');
    } finally {
      setSubmittingWallet(false);
    }
  };

  const handleDeleteWallet = (id: string, name: string) => {
    deleteWallet(id);
    toast.success(t.wallet.toast.walletDeleted(name));
  };

  const handleAddTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingTx) return;
    if (!txForm.amount || parseFloat(txForm.amount) <= 0) {
      toast.error(t.wallet.toast.invalidAmount);
      return;
    }

    setSubmittingTx(true);
    try {
      await addWalletTransaction(selectedWalletId, {
        type: txForm.type,
        amount: parseFloat(txForm.amount),
        note: txForm.note,
        date: txForm.date,
      }, txIdem.getKey());
      txIdem.reset();
      setIsTxOpen(false);
      toast.success(t.wallet.toast.expenseSuccess);
    } catch (err: any) {
      const msg = err?.message?.includes('Insufficient') ? t.wallet.toast.insufficientBalance : err?.message;
      toast.error(msg || t.wallet.toast.invalidAmount);
    } finally {
      setSubmittingTx(false);
    }
  };

  // Top Up = transfer dari dompet lain (mis. BANK → e-wallet). Bukan "uang dari langit".
  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(topUpForm.amount);
    if (submittingTopUp) return;
    if (!amount || amount <= 0) { toast.error(t.wallet.toast.invalidAmount); return; }
    if (!topUpForm.sourceWalletId) { toast.error(t.wallet.toast.fillAllFields); return; }

    setSubmittingTopUp(true);
    try {
      await transferBetweenWallets({
        fromWalletId: topUpForm.sourceWalletId,
        toWalletId: topUpTargetId,
        amount,
        note: topUpForm.note || undefined,
        date: topUpForm.date,
      }, topUpIdem.getKey());
      topUpIdem.reset();
      setIsTopUpOpen(false);
      setTopUpForm({ sourceWalletId: '', amount: '', note: '', date: format(new Date(), 'yyyy-MM-dd') });
      toast.success(t.wallet.toast.topupSuccess);
    } catch (err: any) {
      const msg = err?.message?.includes('Insufficient') ? t.wallet.toast.insufficientBalance : err?.message;
      toast.error(msg || t.wallet.toast.invalidAmount);
    } finally {
      setSubmittingTopUp(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(transferForm.amount);
    if (submittingTransfer) return;
    if (!amount || amount <= 0) { toast.error(t.wallet.toast.invalidAmount); return; }
    if (!transferForm.toWalletId) { toast.error(t.wallet.toast.fillAllFields); return; }
    if (transferForm.fromWalletId === transferForm.toWalletId) { toast.error(t.wallet.toast.fillAllFields); return; }

    setSubmittingTransfer(true);
    try {
      await transferBetweenWallets({
        fromWalletId: transferForm.fromWalletId,
        toWalletId: transferForm.toWalletId,
        amount,
        note: transferForm.note || undefined,
        date: transferForm.date,
      }, transferIdem.getKey());
      transferIdem.reset();
      setIsTransferOpen(false);
      setTransferForm({ fromWalletId: '', toWalletId: '', amount: '', note: '', date: format(new Date(), 'yyyy-MM-dd') });
      toast.success(t.wallet.toast.transferSuccess);
    } catch (err: any) {
      const msg = err?.message?.includes('Insufficient') ? t.wallet.toast.insufficientBalance : err?.message;
      toast.error(msg || t.wallet.toast.invalidAmount);
    } finally {
      setSubmittingTransfer(false);
    }
  };

  const handleDeleteTx = (walletId: string, txId: string) => {
    deleteWalletTransaction(walletId, txId);
    toast.success(t.wallet.toast.txDeleted);
  };

  const toggleExpand = (walletId: string) => {
    setExpandedWallets((prev) => {
      const next = new Set(prev);
      if (next.has(walletId)) next.delete(walletId);
      else next.add(walletId);
      return next;
    });
  };

  const selectedWallet = wallets.find((w) => w.id === selectedWalletId);
  const topUpTarget = wallets.find((w) => w.id === topUpTargetId);

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-foreground">{t.wallet.title}</h1>
            <p className="text-gray-500 dark:text-muted-foreground mt-1">{t.wallet.subtitle}</p>
          </div>
          <Dialog open={isWalletOpen} onOpenChange={setIsWalletOpen}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-600 hover:bg-indigo-700 rounded-xl">
                <Plus className="w-4 h-4 mr-2" />
                {t.wallet.addWallet}
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-2xl">
              <DialogHeader>
                <DialogTitle>{t.wallet.addNewWallet}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddWallet} className="space-y-4">
                <div>
                  <Label htmlFor="wallet-name">{t.wallet.walletName}</Label>
                  <Input
                    id="wallet-name"
                    placeholder={t.wallet.walletNamePlaceholder}
                    value={walletForm.name}
                    onChange={(e) => setWalletForm({ ...walletForm, name: e.target.value })}
                    className="rounded-xl"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="wallet-type">{t.wallet.walletType}</Label>
                  <Select
                    value={walletForm.walletType}
                    onValueChange={(value: 'cash' | 'ewallet' | 'bank') =>
                      setWalletForm({ ...walletForm, walletType: value })
                    }
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WALLET_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {WALLET_ICONS[type]} {t.wallet.typeLabels[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="wallet-balance">{t.wallet.initialBalance}</Label>
                  <Input
                    id="wallet-balance"
                    type="number"
                    placeholder="500000"
                    value={walletForm.initialBalance}
                    onChange={(e) => setWalletForm({ ...walletForm, initialBalance: e.target.value })}
                    className="rounded-xl"
                    required
                  />
                </div>

                <Button type="submit" disabled={submittingWallet} className="w-full bg-indigo-600 hover:bg-indigo-700 rounded-xl">
                  {submittingWallet ? 'Menyimpan...' : t.wallet.addWallet}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Total Balance Card */}
        <Card className="p-6 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-2xl shadow-sm text-white">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-indigo-200">{t.wallet.totalBalance}</p>
              <AmountText
                amount={totalBalance}
                className="text-2xl sm:text-3xl font-bold mt-2 break-words block"
              />
              <p className="text-xs text-indigo-300 mt-2">
                {t.wallet.activeWallets(wallets.length)}
              </p>
            </div>
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
              <WalletIcon className="w-6 h-6 text-white" />
            </div>
          </div>
        </Card>

        {/* Wallet Cards */}
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-foreground mb-3">
            {t.wallet.yourWallets}
          </h2>
          {wallets.length === 0 ? (
            <Card className="p-8 bg-white dark:bg-card rounded-2xl shadow-sm">
              <p className="text-center text-gray-400 dark:text-muted-foreground">{t.wallet.noWallets}</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {wallets.map((wallet) => {
                const colorClass = WALLET_COLORS[wallet.walletType];
                const icon = WALLET_ICONS[wallet.walletType];
                const typeLabel = t.wallet.typeLabels[wallet.walletType];
                const isExpanded = expandedWallets.has(wallet.id);
                const totalIn = wallet.transactions
                  .filter((tx) => tx.type === 'topup' || tx.type === 'transfer_in')
                  .reduce((sum, tx) => sum + tx.amount, 0);
                const totalOut = wallet.transactions
                  .filter((tx) => tx.type === 'expense' || tx.type === 'transfer_out' || tx.type === 'wishlist_fund')
                  .reduce((sum, tx) => sum + tx.amount, 0);

                return (
                  <div key={wallet.id} className="space-y-3">
                    <Card
                      className={`p-4 sm:p-5 rounded-2xl shadow-sm border ${colorClass} hover:shadow-md transition-shadow`}
                    >
                      <div className="space-y-4">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xl">{icon}</span>
                              <h3 className="font-semibold text-gray-900 dark:text-foreground truncate">{wallet.name}</h3>
                            </div>
                            <span className="inline-block px-2 py-0.5 text-xs rounded-full mt-1 bg-white/80 text-gray-600 dark:text-muted-foreground border border-gray-200 dark:border-border">
                              {typeLabel}
                            </span>
                          </div>
                          <button
                            onClick={() => handleDeleteWallet(wallet.id, wallet.name)}
                            className="p-2 hover:bg-white/80 rounded-lg transition-colors flex-shrink-0"
                            aria-label="Delete wallet"
                          >
                            <Trash2 className="w-4 h-4 text-red-500 dark:text-red-400" />
                          </button>
                        </div>

                        {/* Balance */}
                        <div>
                          <p className="text-xs text-gray-600 dark:text-muted-foreground">{t.wallet.currentBalance}</p>
                          <AmountText
                            amount={wallet.currentBalance}
                            className={`text-xl sm:text-2xl font-bold mt-1 break-words block ${
                              wallet.currentBalance < 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-foreground'
                            }`}
                          />
                          {wallet.currentBalance < 0 && (
                            <span className="inline-block mt-1.5 px-2 py-0.5 text-xs font-medium rounded-full bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-500/30">
                              {t.wallet.debtRunning}
                            </span>
                          )}
                        </div>

                        {/* Summary */}
                        <div className="flex items-center gap-4 text-xs">
                          <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
                            <TrendingUp className="w-3 h-3" />
                            <AmountText amount={totalIn} prefix="+" />
                          </div>
                          <div className="flex items-center gap-1 text-red-600 dark:text-red-400">
                            <TrendingDown className="w-3 h-3" />
                            <AmountText amount={totalOut} prefix="-" />
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="grid grid-cols-3 gap-1.5">
                          <Button
                            size="sm"
                            className="bg-green-600 hover:bg-green-700 rounded-xl text-xs px-2 disabled:opacity-50"
                            onClick={() => {
                              setTopUpTargetId(wallet.id);
                              setTopUpForm({ sourceWalletId: '', amount: '', note: '', date: format(new Date(), 'yyyy-MM-dd') });
                              setIsTopUpOpen(true);
                            }}
                            disabled={wallets.length < 2}
                          >
                            <Plus className="w-3 h-3 mr-1" />
                            {t.wallet.topUpBtn}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-xl text-xs px-2"
                            onClick={() => {
                              setSelectedWalletId(wallet.id);
                              setTxForm({ type: 'expense', amount: '', note: '', date: format(new Date(), 'yyyy-MM-dd') });
                              setIsTxOpen(true);
                            }}
                          >
                            <TrendingDown className="w-3 h-3 mr-1" />
                            {t.wallet.expenseBtn}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-xl text-xs px-2 border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
                            onClick={() => {
                              setTransferForm({
                                fromWalletId: wallet.id,
                                toWalletId: '',
                                amount: '',
                                note: '',
                                date: format(new Date(), 'yyyy-MM-dd'),
                              });
                              setIsTransferOpen(true);
                            }}
                            disabled={wallets.length < 2}
                          >
                            <ArrowLeftRight className="w-3 h-3 mr-1" />
                            {t.wallet.transferBtn}
                          </Button>
                        </div>

                        {/* Expand/Collapse */}
                        {wallet.transactions.length > 0 && (
                          <button
                            onClick={() => toggleExpand(wallet.id)}
                            className="flex items-center gap-1 text-xs text-gray-500 dark:text-muted-foreground hover:text-gray-700 dark:hover:text-foreground transition-colors w-full justify-center"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                            {isExpanded
                              ? t.wallet.hideHistory(wallet.transactions.length)
                              : t.wallet.showHistory(wallet.transactions.length)}
                          </button>
                        )}
                      </div>
                    </Card>

                    {/* Transaction History */}
                    {isExpanded && wallet.transactions.length > 0 && (
                      <Card className="p-3 bg-white dark:bg-card rounded-2xl shadow-sm">
                        <div className="space-y-2">
                          {wallet.transactions.map((tx) => {
                            const isTransfer = tx.type === 'transfer_out' || tx.type === 'transfer_in';
                            const isPositive = tx.type === 'topup' || tx.type === 'transfer_in';
                            const iconBg = isTransfer ? 'bg-indigo-100 dark:bg-indigo-500/15' : isPositive ? 'bg-green-100 dark:bg-green-500/15' : 'bg-red-100 dark:bg-red-500/15';
                            const iconColor = isTransfer ? 'text-indigo-600 dark:text-indigo-400' : isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
                            const amountColor = isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
                            const label = tx.type === 'transfer_out'
                              ? t.wallet.transferOut
                              : tx.type === 'transfer_in'
                              ? t.wallet.transferIn
                              : tx.type === 'wishlist_fund'
                              ? t.wallet.wishlistFund
                              : null;

                            return (
                              <div
                                key={tx.id}
                                className="flex items-center justify-between gap-2 p-2.5 bg-gray-50 dark:bg-muted/60 rounded-xl"
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg}`}>
                                    {isTransfer ? (
                                      <ArrowLeftRight className={`w-4 h-4 ${iconColor}`} />
                                    ) : isPositive ? (
                                      <TrendingUp className={`w-4 h-4 ${iconColor}`} />
                                    ) : (
                                      <TrendingDown className={`w-4 h-4 ${iconColor}`} />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <AmountText
                                      amount={tx.amount}
                                      prefix={isPositive ? '+' : '-'}
                                      className={`text-xs font-semibold ${amountColor}`}
                                    />
                                    {label && <p className="text-xs text-indigo-500 dark:text-indigo-400">{label}</p>}
                                    {tx.note && <p className="text-xs text-gray-500 dark:text-muted-foreground truncate">{tx.note}</p>}
                                    <p className="text-xs text-gray-400 dark:text-muted-foreground">
                                      {format(parseISO(tx.date), 'MMM dd, yyyy')}
                                    </p>
                                  </div>
                                </div>
                                {!isTransfer && (
                                  <button
                                    onClick={() => handleDeleteTx(wallet.id, tx.id)}
                                    className="p-1.5 hover:bg-red-100 dark:hover:bg-red-500/15 rounded-md transition-colors flex-shrink-0"
                                    aria-label="Delete transaction"
                                  >
                                    <Trash2 className="w-3 h-3 text-red-400" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </Card>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Transfer Dialog */}
        <Dialog open={isTransferOpen} onOpenChange={setIsTransferOpen}>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle>{t.wallet.transferTitle}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleTransfer} className="space-y-4">
              <div>
                <Label>{t.wallet.fromWallet}</Label>
                <Select
                  value={transferForm.fromWalletId}
                  onValueChange={(value) => setTransferForm({ ...transferForm, fromWalletId: value, toWalletId: '' })}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {wallets.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {WALLET_ICONS[w.walletType]} {w.name} — Rp {w.currentBalance.toLocaleString('id-ID')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>{t.wallet.toWallet}</Label>
                <Select
                  value={transferForm.toWalletId}
                  onValueChange={(value) => setTransferForm({ ...transferForm, toWalletId: value })}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {wallets
                      .filter((w) => w.id !== transferForm.fromWalletId)
                      .map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {WALLET_ICONS[w.walletType]} {w.name} — Rp {w.currentBalance.toLocaleString('id-ID')}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>{t.wallet.amount}</Label>
                <Input
                  type="number"
                  placeholder="100000"
                  value={transferForm.amount}
                  onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })}
                  className="rounded-xl"
                  required
                />
              </div>

              <div>
                <Label>{t.wallet.date}</Label>
                <Input
                  type="date"
                  value={transferForm.date}
                  onChange={(e) => setTransferForm({ ...transferForm, date: e.target.value })}
                  className="rounded-xl"
                  required
                />
              </div>

              <div>
                <Label>{t.wallet.note}</Label>
                <Input
                  placeholder={t.wallet.notePlaceholder}
                  value={transferForm.note}
                  onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })}
                  className="rounded-xl"
                />
              </div>

              <Button type="submit" disabled={submittingTransfer} className="w-full bg-indigo-600 hover:bg-indigo-700 rounded-xl">
                <ArrowLeftRight className="w-4 h-4 mr-2" />
                {submittingTransfer ? 'Memproses...' : t.wallet.transferBtn}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Top Up Dialog — transfer dari dompet lain (bank berkurang, dompet nambah) */}
        <Dialog open={isTopUpOpen} onOpenChange={setIsTopUpOpen}>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle>{t.wallet.topUpBalance}</DialogTitle>
              {topUpTarget && (
                <p className="text-sm text-gray-500 dark:text-muted-foreground">
                  {WALLET_ICONS[topUpTarget.walletType]} {topUpTarget.name}
                </p>
              )}
            </DialogHeader>
            <form onSubmit={handleTopUp} className="space-y-4">
              <div>
                <Label>{t.wallet.topUpFrom}</Label>
                <Select
                  value={topUpForm.sourceWalletId}
                  onValueChange={(value) => setTopUpForm({ ...topUpForm, sourceWalletId: value })}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder={t.wallet.selectSource} />
                  </SelectTrigger>
                  <SelectContent>
                    {wallets
                      .filter((w) => w.id !== topUpTargetId)
                      .map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {WALLET_ICONS[w.walletType]} {w.name} — Rp {w.currentBalance.toLocaleString('id-ID')}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>{t.wallet.amount}</Label>
                <Input
                  type="number"
                  placeholder="100000"
                  value={topUpForm.amount}
                  onChange={(e) => setTopUpForm({ ...topUpForm, amount: e.target.value })}
                  className="rounded-xl"
                  required
                />
              </div>

              <div>
                <Label>{t.wallet.date}</Label>
                <Input
                  type="date"
                  value={topUpForm.date}
                  onChange={(e) => setTopUpForm({ ...topUpForm, date: e.target.value })}
                  className="rounded-xl"
                  required
                />
              </div>

              <div>
                <Label>{t.wallet.note}</Label>
                <Input
                  placeholder={t.wallet.notePlaceholder}
                  value={topUpForm.note}
                  onChange={(e) => setTopUpForm({ ...topUpForm, note: e.target.value })}
                  className="rounded-xl"
                />
              </div>

              <Button type="submit" disabled={submittingTopUp} className="w-full bg-green-600 hover:bg-green-700 rounded-xl">
                <Plus className="w-4 h-4 mr-2" />
                {submittingTopUp ? 'Memproses...' : t.wallet.topUpBtn}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Transaction Dialog */}
        <Dialog open={isTxOpen} onOpenChange={setIsTxOpen}>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle>{t.wallet.recordExpense}</DialogTitle>
              {selectedWallet && (
                <p className="text-sm text-gray-500 dark:text-muted-foreground">
                  {WALLET_ICONS[selectedWallet.walletType]} {selectedWallet.name}
                </p>
              )}
            </DialogHeader>
            <form onSubmit={handleAddTx} className="space-y-4">
              <div>
                <Label htmlFor="tx-amount">{t.wallet.amount}</Label>
                <Input
                  id="tx-amount"
                  type="number"
                  placeholder="100000"
                  value={txForm.amount}
                  onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
                  className="rounded-xl"
                  required
                />
              </div>

              <div>
                <Label htmlFor="tx-date">{t.wallet.date}</Label>
                <Input
                  id="tx-date"
                  type="date"
                  value={txForm.date}
                  onChange={(e) => setTxForm({ ...txForm, date: e.target.value })}
                  className="rounded-xl"
                  required
                />
              </div>

              <div>
                <Label htmlFor="tx-note">{t.wallet.note}</Label>
                <Input
                  id="tx-note"
                  placeholder={t.wallet.notePlaceholder}
                  value={txForm.note}
                  onChange={(e) => setTxForm({ ...txForm, note: e.target.value })}
                  className="rounded-xl"
                />
              </div>

              <Button
                type="submit"
                disabled={submittingTx}
                className="w-full rounded-xl bg-red-600 hover:bg-red-700"
              >
                {submittingTx ? 'Memproses...' : t.wallet.recordExpense}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </PageTransition>
  );
};
