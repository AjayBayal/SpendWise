import { useRouter } from 'expo-router';
import { Bot, CircleStop, Mic } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { ActionRow, Amount, DataRow, Field, Picker, Problem, Sheet } from '../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../components/ui';
import { assistantReply, categoryChange, parseExpenseTranscript, sampleQuestions, suggestCategory, type ExpenseSuggestion } from '../domain/assisted';
import { journalAmount, journalCategory, type LedgerEntry } from '../domain/core-ledger';
import { useTheme } from '../theme/theme';
import { categoryName, demoUuid, entryAccounts, period, today, useFinance, useMutation } from './core/shared';
import { useDemo } from './demo-state';

function useOpenDraft(source: 'Assistant' | 'Voice') {
  const router = useRouter();
  const setDraft = useDemo(state => state.setDraft);
  return (draft: ExpenseSuggestion) => {
    const id = demoUuid();
    setDraft({ ...draft, id, source });
    router.push({ pathname: '/transactions/new-expense', params: { draft: id } });
  };
}

function DraftCard({ draft, onReview }: { draft: ExpenseSuggestion; onReview: () => void }) {
  const { categories } = useFinance();
  return <Card tinted>
    <Label variant="section">Suggested expense</Label>
    <DataRow label="Amount">{draft.amount ? <Amount paise={draft.amount} /> : <Label>Needs input</Label>}</DataRow>
    <DataRow label="Merchant or description"><Label>{draft.description || 'Needs input'}</Label></DataRow>
    {draft.merchant && <DataRow label="Recognized merchant"><Label>{draft.merchant}</Label></DataRow>}
    <DataRow label="Category"><Label>{categories.find(row => row.id === draft.categoryId)?.name ?? 'Needs input'}</Label></DataRow>
    <DataRow label="Payment method"><Label>{draft.method ?? 'Needs input'}</Label></DataRow>
    <DataRow label="Date"><Label>{draft.date ?? 'Needs input'}</Label></DataRow>
    <Label variant="muted">Choose the financial account in the expense form.</Label>
    {draft.issues.length > 0 && <Label variant="muted">{draft.issues.join(' ')}</Label>}
    <Button label="Edit and review draft" onPress={onReview} />
  </Card>;
}

export function AssistantScreen() {
  const snapshot = useFinance();
  const { colors } = useTheme();
  const openDraft = useOpenDraft('Assistant');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<{ question: string; answer?: ReturnType<typeof assistantReply>; id: string }[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const summary = period(snapshot);
  function send(value: string) {
    if (timer.current) return;
    const text = value.trim();
    if (!text) { setError('Enter a question or choose an example.'); return; }
    const id = demoUuid();
    setQuestion('');
    setError('');
    setPending(true);
    setMessages(previous => [...previous, { question: text, id }].slice(-20));
    timer.current = setTimeout(() => {
      try {
        const answer = assistantReply(text, snapshot, today());
        setMessages(previous => previous.map(row => row.id === id ? { ...row, answer } : row));
      } catch { setError('This demo could not calculate an answer. Try a suggested question or review your recorded amounts.'); }
      finally { timer.current = undefined; setPending(false); }
    }, 240);
  }
  return <Screen form>
    <Card tinted><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Bot size={32} color={colors.action} />
      <View style={{ flex: 1 }}><Label variant="section">SpendWise demo assistant</Label>
        <Label variant="muted">Local, rule-based answers from your fictional ledger.</Label></View>
    </View>
      <DataRow label="Recorded income"><Amount paise={summary.income} tone="income" /></DataRow>
      <DataRow label="Net expenses"><Amount paise={summary.expense} tone="expense" /></DataRow>
    </Card>
    <Card><Label variant="section">Try asking</Label>
      {sampleQuestions.map(value => <Button key={value} secondary disabled={pending} label={value} onPress={() => send(value)} />)}
    </Card>
    <Field label="Ask about your finances" value={question} onChangeText={setQuestion} maxLength={240} multiline />
    <Button label={pending ? 'Preparing answer…' : 'Send message'} disabled={pending} onPress={() => send(question)} />
    {pending && <ActivityIndicator accessibilityLabel="Preparing demo answer" color={colors.action} />}
    {error && <Problem>{error}</Problem>}
    {messages.length > 0 && <Button secondary label="Clear conversation" onPress={() => {
      clearTimeout(timer.current);
      timer.current = undefined;
      setMessages([]); setPending(false); setError('');
    }} />}
    {messages.map(row => <View key={row.id} style={{ gap: 8 }}>
      <Card tinted><Label>{row.question}</Label></Card>
      {row.answer && <Card><Label variant="muted">SpendWise demo assistant</Label><Label>{row.answer.text}</Label></Card>}
      {row.answer?.draft && <DraftCard draft={row.answer.draft} onReview={() => openDraft(row.answer!.draft!)} />}
    </View>)}
  </Screen>;
}

const transcripts = {
  English: 'I paid ₹180 for coffee at Demo Cafe by UPI today',
  Hindi: 'आज पेट्रोल के लिए ₹५०० का भुगतान नकद किया',
  Hinglish: 'Aaj kirana par 650 rupaye UPI se kharch kiye',
};

export function VoiceScreen() {
  const { colors } = useTheme();
  const openDraft = useOpenDraft('Voice');
  const [language, setLanguage] = useState<keyof typeof transcripts>('Hinglish');
  const [transcript, setTranscript] = useState('');
  const [draft, setDraft] = useState<ExpenseSuggestion>();
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function finish() {
    clearTimeout(timer.current);
    timer.current = undefined;
    setRecording(false);
    setTranscript(transcripts[language]);
  }
  return <Screen form>
    <Card tinted>
      <View style={{ alignItems: 'center', gap: 12 }}>
        {recording ? <CircleStop size={44} color={colors.action} /> : <Mic size={44} color={colors.action} />}
        <Label variant="section">{recording ? 'Simulating recording…' : 'Simulated voice entry'}</Label>
      </View>
      <Label variant="muted">Load a fictional example or type a fictional transcript. Microphone access is unavailable.</Label>
      <Button label={recording ? 'Stop simulation' : transcript ? 'Simulate again' : 'Simulate recording'} onPress={() => {
        if (timer.current) { finish(); return; }
        setDraft(undefined); setError(''); setRecording(true);
        timer.current = setTimeout(finish, 650);
      }} />
    </Card>
    <Picker label="Example language" value={language} onChange={value => {
      clearTimeout(timer.current); timer.current = undefined;
      setRecording(false); setLanguage(value); setTranscript(''); setDraft(undefined); setError('');
    }} choices={(Object.keys(transcripts) as (keyof typeof transcripts)[]).map(value => ({ value, label: value }))} />
    <Field label="Transcript" value={transcript} onChangeText={value => { setTranscript(value); setDraft(undefined); setError(''); }}
      editable={!recording} multiline maxLength={320} placeholder={transcripts[language]} />
    {error && <Problem>{error}</Problem>}
    <Button label="Parse transcript" disabled={recording} onPress={() => {
      if (!transcript.trim()) { setError('Enter a transcript or load a fictional example.'); return; }
      const parsed = parseExpenseTranscript(transcript, today());
      setError(parsed.amount === undefined ? 'The amount must be completed in the draft.' : '');
      setDraft(parsed);
    }} />
    {draft && <DraftCard draft={draft} onReview={() => openDraft(draft)} />}
  </Screen>;
}

export function CategorizationScreen() {
  const snapshot = useFinance();
  const [entry, select] = useState<LedgerEntry>();
  const [showAll, setShowAll] = useState(false);
  const [saved, setSaved] = useState(false);
  const expenses = snapshot.active.filter(row => row.kind === 'expense');
  const items = expenses.map(row => ({ row, suggestion: suggestCategory(row.description) }));
  const suggested = items.filter(({ row, suggestion }) => suggestion && suggestion.categoryId !== journalCategory(row) &&
    snapshot.categories.some(category => category.id === suggestion.categoryId));
  const visible = showAll ? items : suggested;
  return <Screen>
    <Card tinted><Label variant="section">{suggested.length} suggested changes</Label>
      <Label variant="muted">Local keywords suggest categories. You can review or override every change.</Label>
      <Button secondary label={showAll ? 'Show suggested changes' : 'Review all expenses'} onPress={() => setShowAll(!showAll)} />
    </Card>
    {saved && <Card><Label>Category updated.</Label></Card>}
    {!visible.length && <StateCard title={expenses.length ? 'No suggested changes' : 'No recorded expenses'}
      detail={expenses.length ? 'Review all expenses for manual corrections or unrecognized descriptions.' : 'Record an expense to see category suggestions.'} />}
    {visible.map(({ row, suggestion }) => <Card key={row.id}>
      <ActionRow label={row.description} detail={'Current category · ' + (categoryName(snapshot, row) ?? 'Uncategorized')}
        trailing={<Amount paise={journalAmount(row)} />} onPress={() => { setSaved(false); select(row); }} />
      <Label variant="muted">{suggestion ? 'Keyword match · ' + suggestion.keyword : 'No unambiguous keyword match'}</Label>
    </Card>)}
    {entry && <CategoryReview key={entry.id} entry={entry} onClose={() => select(undefined)} onSaved={() => { select(undefined); setSaved(true); }} />}
  </Screen>;
}

function CategoryReview({ entry, onClose, onSaved }: { entry: LedgerEntry; onClose: () => void; onSaved: () => void }) {
  const snapshot = useFinance();
  const suggested = suggestCategory(entry.description);
  const current = journalCategory(entry);
  const [category, setCategory] = useState(suggested?.categoryId ?? current ?? '');
  const mutation = useMutation();
  const name = (id?: string) => snapshot.categories.find(row => row.id === id)?.name ?? 'Uncategorized';
  return <Sheet title="Review category change" onClose={() => { if (!mutation.busy) onClose(); }}>
    <Label>{entry.description}</Label>
    <DataRow label="Amount"><Amount paise={journalAmount(entry)} /></DataRow>
    <DataRow label="Account and method"><Label>{entryAccounts(snapshot, entry)} · {entry.method}</Label></DataRow>
    <DataRow label="Current category"><Label>{name(current)}</Label></DataRow>
    <Label variant="muted">{suggested ? 'Suggested ' + name(suggested.categoryId) + ' from “' + suggested.keyword + '”.' : 'Choose a category manually.'}</Label>
    <Picker label="Proposed category" value={category} onChange={setCategory}
      choices={snapshot.categories.filter(row => row.kind === 'expense').map(row => ({ value: row.id, label: row.name }))} />
    {mutation.error && <Problem>{mutation.error.message}</Problem>}
    <Button label={mutation.busy ? 'Saving…' : 'Confirm category change'} disabled={!category || category === current || mutation.busy}
      onPress={() => {
        try { void mutation.submit(categoryChange(entry, category), onSaved); }
        catch (error) { mutation.showError(error); }
      }} />
    <Button secondary label="Cancel" disabled={mutation.busy} onPress={onClose} />
  </Sheet>;
}
