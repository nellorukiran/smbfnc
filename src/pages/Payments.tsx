import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/services/api';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Customer, CustomerTransaction, TransactionHistory } from '@/types/database';
import { Search, CreditCard, Loader2, IndianRupee, CheckCircle, Calendar, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';

const Payments = () => {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [searchId, setSearchId] = useState(searchParams.get('customerId') || '');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [transaction, setTransaction] = useState<CustomerTransaction | null>(null);
  const [transactionHistory, setTransactionHistory] = useState<TransactionHistory[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [lastDue, setLastDue] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [pendingPaymentAmount, setPendingPaymentAmount] = useState(0);
  //const [penalty, setPenalty] = useState('');
  //const [totalDues, setTotalDues] = useState('');
  const [totalDueAmount, setTotalDueAmount] = useState('');

  useEffect(() => {
    if (searchParams.get('customerId')) {
      handleSearch();
    }
  }, []);

  const handleSearch = async () => {
    if (!searchId.trim()) {
      toast.error('Please enter a customer ID');
      return;
    }

    setLoading(true);
    setCustomer(null);
    setTransaction(null);
    setLastDue(false);
    //setPenalty(''); // Reset penalty

    try {
      // Fetch customer details
      const { data: customerData } = await api.get(`/customers/${searchId.trim()}`);
      setCustomer(customerData);

      // Fetch transaction details
      const { data: transactionData } = await api.get(`/customers/${searchId.trim()}/transaction-details`);

      if (transactionData) {
        setTransaction(transactionData);
        const monthlyDue = Number(transactionData.per_month_due || 0);
        const totalDue = Number(transactionData.totalDueAmount || 0);
        setPaymentAmount(String(Math.min(monthlyDue, totalDue)));
        //setTotalDues(transactionData.total_dues?.toString() || '0');
        setTotalDueAmount(transactionData.totalDueAmount?.toString() || '0');
      }

      // Fetch transaction history
      const { data: historyData } = await api.get(`/customers/${searchId.trim()}/history`);
      setTransactionHistory(historyData || []);
    } catch (error: any) {
      console.error('Error searching customer:', error);
      if (error.response && error.response.status === 404) {
        toast.error('Customer not found');
      } else {
        toast.error('Failed to fetch customer details');
      }
    } finally {
      setLoading(false);
    }
  };

  const submitPayment = async (amount: number) => {
    setSubmitting(true);

    try {
      const payload = {
        customerId: customer.customer_id,
        amount: amount,
        paymentDate: paymentDate,
        lastDue,
        //totalDues: totalDues,
        createdBy: user?.user_name || 'ADMIN',
        //penalty: penalty ? parseFloat(penalty) : 0
      };

      await api.post('/payments', payload);

      toast.success(`Payment of ₹${amount.toLocaleString()} recorded successfully!`);

      // Refresh data
      handleSearch();
    } catch (error: any) {
      console.error('Error processing payment:', error);
      toast.error(error.response?.data?.message || 'Failed to process payment');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!customer) {
      toast.error('Please search for a customer first');
      return;
    }

    const amount = parseFloat(paymentAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }

    if (lastDue) {
      setPendingPaymentAmount(amount);
      setConfirmationOpen(true);
      return;
    }

    await submitPayment(amount);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatDisplayDate = (value: string | null | undefined) => {
    if (!value) return 'N/A';

    const parsedDate = new Date(value);
    if (Number.isNaN(parsedDate.getTime())) return 'N/A';

    const day = String(parsedDate.getDate()).padStart(2, '0');
    const month = parsedDate.toLocaleString('en-US', { month: 'short' });
    const year = parsedDate.getFullYear();

    return `${day}-${month}-${year}`;
  };

  return (
    <DashboardLayout>
      <AlertDialog open={confirmationOpen} onOpenChange={setConfirmationOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close customer account?</AlertDialogTitle>
            <AlertDialogDescription>
              This payment will close the customer account. A record will be added to Transaction History, the due record will be removed, and customer status will be updated as Closed 'D'. Do you want to proceed?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={submitting}
              onClick={() => {
                setConfirmationOpen(false);
                void submitPayment(pendingPaymentAmount);
              }}
            >
              {submitting ? 'Processing...' : 'Proceed'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        {/* Header */}
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">Payment Processing</h1>
          <p className="text-muted-foreground mt-1">
            Record customer payments and update balances.
          </p>
        </div>

        {/* Search */}
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-lg">Search Customer</CardTitle>
            <CardDescription>Enter the customer ID to search</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <div className="flex-1">
                <Input
                  placeholder="Enter Customer ID"
                  value={searchId}
                  onChange={(e) => setSearchId(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <Button onClick={handleSearch} disabled={loading}>
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Search className="mr-2 h-4 w-4" />
                    Search
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Customer Details */}
        {customer && (
          <Accordion type="single" collapsible defaultValue="" className="w-full">
            <AccordionItem value="customer-details" className="border-0 rounded-lg overflow-hidden bg-card">
              <AccordionTrigger className="px-4 py-3 hover:no-underline rounded-lg bg-card">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 text-left">
                    <User className="h-5 w-5 text-primary" />
                    <div>
                      <div className="font-display text-lg">{customer.customer_name}</div>
                      <div className="text-sm text-muted-foreground">Customer ID: {customer.customer_id}</div>
                    </div>
                  </div>
                  <Badge variant={customer.cust_status === 'ACTIVE' ? 'default' : 'secondary'}
                    className={`w-fit ${customer.cust_status === 'ACTIVE'
                      ? 'bg-success hover:bg-success/80'
                      : ''}`}>
                    {customer.cust_status}
                  </Badge>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 pt-0">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
                  <Card className="lg:col-span-2">
                    <CardHeader className="pb-3">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div>
                          <CardTitle className="font-display text-lg">{customer.customer_name}</CardTitle>
                          <CardDescription>Customer ID: {customer.customer_id}</CardDescription>
                        </div>
                        <Badge variant={customer.cust_status === 'ACTIVE' ? 'default' : 'secondary'}
                          className={`w-fit ${customer.cust_status === 'ACTIVE'
                            ? 'bg-success hover:bg-success/80'
                            : ''}`}>
                          {customer.cust_status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="p-3 sm:p-4 bg-muted/50 rounded-lg flex justify-between sm:block items-center">
                          <p className="text-sm text-muted-foreground">Product</p>
                          <p className="font-medium text-right sm:text-left">{customer.product_name || '0'}</p>
                        </div>
                        <div className="p-3 sm:p-4 bg-muted/50 rounded-lg flex justify-between sm:block items-center">
                          <p className="text-sm text-muted-foreground">Sale Price</p>
                          <p className="font-medium text-right sm:text-left">{formatCurrency(Number(customer.sale_price))}</p>
                        </div>
                        <div className="p-3 sm:p-4 bg-muted/50 rounded-lg flex justify-between sm:block items-center">
                          <p className="text-sm text-muted-foreground">Advance</p>
                          <p className="font-medium text-right sm:text-left">{formatCurrency(Number(customer.advance))}</p>
                        </div>
                        
                        <div className="p-3 sm:p-4 bg-muted/50 rounded-lg flex justify-between sm:block items-center">
                          <p className="text-sm text-muted-foreground">Monthly EMI</p>
                          <p className="font-medium text-right sm:text-left">{formatCurrency(Number(customer.per_month_due))}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-3">
                        <div className="p-3 sm:p-4 bg-muted/50 rounded-lg flex justify-between sm:block items-center">
                          <p className="text-sm text-muted-foreground">Penalty</p>
                          <p className="font-medium text-right sm:text-left">{customer.penalty || 'N/A'}</p>
                        </div>
                        <div className="p-3 sm:p-4 bg-muted/50 rounded-lg flex justify-between sm:block items-center">
                          <p className="text-sm text-muted-foreground">Total Dues</p>
                          <p className="font-medium text-right sm:text-left">{formatCurrency(Number(customer.total_dues))}</p>
                        </div>
                        <div className="p-3 sm:p-4 bg-muted/50 rounded-lg flex justify-between sm:block items-center">
                          <p className="text-sm text-muted-foreground">Total Due</p>
                          <p className="font-medium text-warning text-right sm:text-left">{formatCurrency(Number(customer.due_amt))}</p>
                        </div>
                        <div className="p-3 sm:p-4 bg-muted/50 rounded-lg flex justify-between sm:block items-center">
                          <p className="text-sm text-muted-foreground">Outstanding</p>
                          <p className="font-medium text-warning text-right sm:text-left">{formatCurrency(Number(customer.total_due_amount))}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Contact Information Card */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="font-display text-lg flex items-center gap-2">
                        <User className="h-5 w-5 text-primary" />
                        Contact Information
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Phone Number</p>
                          <p className="font-medium">{customer.phone_number || 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Address</p>
                          <p className="font-medium">{customer.address || 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Shop Name</p>
                          <p className="font-medium">{customer.shop_name || 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Purchase Date</p>
                          <p className="font-medium">{customer.purchase_date ? new Date(customer.purchase_date).toLocaleDateString() : 'N/A'}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}


        {/* Payment Form */}
        {customer && transaction && (
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" />
                Record Payment
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePayment} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="paymentAmount">Payment Amount (₹)</Label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="paymentAmount"
                        type="number"
                        placeholder="Enter amount"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        className="pl-10"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="paymentDate">Payment Date</Label>
                      
                    </div>
                    <Input
                      id="paymentDate"
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="w-full"
                      required
                    />
                  </div>
                  {/* <div className="space-y-2">
                    <Label htmlFor="penalty">Penalty (₹)</Label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="penalty"
                        type="number"
                        placeholder="0"
                        value={penalty}
                        onChange={(e) => setPenalty(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="totalDues">Remaining Dues (₹)</Label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="totalDues"
                        type="number"
                        value={totalDues}
                        onChange={(e) => setTotalDues(e.target.value)}
                        className="pl-10"
                        required
                      />
                    </div>
                  </div> */}

                </div>

                {/* Quick amount buttons */}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const monthlyDue = Number(transaction.per_month_due || 0);
                      const totalDue = Number(transaction.totalDueAmount || 0);
                      setPaymentAmount(String(Math.min(monthlyDue, totalDue)));
                    }}
                  >
                    Monthly Due: ₹{Math.round(Math.min(Number(transaction.per_month_due || 0), Number(transaction.totalDueAmount || 0))).toLocaleString()}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPaymentAmount(String(transaction.totalDueAmount || 0))}
                  >
                    Full Amount: ₹{Math.round(Number(transaction.totalDueAmount)).toLocaleString()}
                  </Button>
                  <div className="flex shrink-0 items-center gap-2">
                        <Checkbox
                          id="lastDue"
                          className="h-5 w-5"
                          checked={lastDue}
                          onCheckedChange={(checked) => setLastDue(checked === true)}
                        />
                        <Label htmlFor="lastDue" className="text-base">Last Due</Label>
                      </div>
                </div>

                <Button type="submit" className="w-full gradient-primary" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Record Payment
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Closed Status Message */}
        {customer && (customer.cust_status === 'CLOSED' || customer.cust_status === 'D') && (
          <Card className="bg-success/5 border-success/20">
            <CardContent className="py-8 text-center">
              <CheckCircle className="h-12 w-12 text-success mx-auto mb-4" />
              <h3 className="font-display text-xl font-bold text-success">Loan Fully Paid</h3>
              <p className="text-muted-foreground mt-2">
                This customer has completed all payments.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Transaction History */}
        {customer && transaction && transactionHistory.length > 0 && (
          <Accordion type="single" collapsible defaultValue="" className="w-full">
            <AccordionItem value="transaction-history" className="border-0 rounded-lg overflow-hidden bg-card">
              <AccordionTrigger className="px-4 py-3 hover:no-underline rounded-lg bg-card">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 text-left">
                    <Calendar className="h-5 w-5 text-primary" />
                    <div>
                      <div className="font-display text-lg">Transaction History</div>
                      <div className="text-sm text-muted-foreground">Complete payment history for {customer.customer_name}</div>
                    </div>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 pt-0">
                <Card className="border-0 shadow-none">
                  <CardContent>
                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="p-4 bg-muted/50 rounded-lg">
                        <p className="text-sm text-muted-foreground">Total Payments</p>
                        <p className="text-2xl font-bold text-success">
                          {transactionHistory.length}
                        </p>
                      </div>
                      <div className="p-4 bg-muted/50 rounded-lg">
                        <p className="text-sm text-muted-foreground">Total Paid</p>
                        <p className="text-2xl font-bold text-success">
                          {formatCurrency(
                            transactionHistory.reduce((sum, h) => sum + Number(h.paid_due), 0)
                          )}
                        </p>
                      </div>
                      <div className="p-4 bg-muted/50 rounded-lg">
                        <p className="text-sm text-muted-foreground">Current Balance</p>
                        <p className="text-2xl font-bold text-warning">
                          {formatCurrency(Number(transaction?.totalDueAmount || 0))}
                        </p>
                      </div>
                    </div>
                    <div className="mt-6 rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Transaction ID</TableHead>
                            <TableHead>Payment Date</TableHead>
                            <TableHead>Amount Paid</TableHead>
                            <TableHead>Balance Due</TableHead>
                            <TableHead>Created By</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {transactionHistory.map((history) => (
                            <TableRow key={history.id}>
                              <TableCell className="font-medium">
                                {history.transaction_id}
                              </TableCell>
                              <TableCell>
                                {formatDisplayDate(history.paid_date)}
                              </TableCell>
                              <TableCell className="text-success font-medium">
                                {formatCurrency(Number(history.paid_due))}
                              </TableCell>
                              <TableCell className={Number(history.balance_due) > 0 ? "text-warning" : "text-success"}>
                                {formatCurrency(Number(history.balance_due))}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <User className="h-4 w-4 text-muted-foreground" />
                                  {history.created_by || 'SYSTEM'}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}

        {/* No Transaction History */}
        {customer && transactionHistory.length === 0 && (
          <Card className="bg-muted/30">
            <CardContent className="py-8 text-center">
              <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-display text-xl font-bold">No Transaction History</h3>
              <p className="text-muted-foreground mt-2">
                No payment records found for this customer yet.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Payments;
