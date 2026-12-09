import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Amount, DataRow } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { shiftDay } from '../../domain/analytics';
import { spendingForecast } from '../../domain/forecast';
import { sumPaise } from '../../domain/money';
import { useTheme } from '../../theme/theme';
import { monthLabel, useFinance } from '../core/shared';
import { Metric, ProgressBar, safelyProject, shortDate, TrendChart, useReportingDay, Warning } from './ui';

export function PredictionScreen() {
  const snapshot = useFinance();
  const router = useRouter();
  const { colors } = useTheme();
  const today = useReportingDay();
  const month = today.slice(0, 7);
  const model = safelyProject(() => {
    const result = spendingForecast(snapshot.entries, snapshot.accounts, snapshot.planning, snapshot.obligations, today);
    let cumulative = 0;
    const trend = result.actual.trend.map(bucket => {
      cumulative = sumPaise([cumulative, bucket.netExpense]);
      return cumulative;
    });
    return { ...result, trend };
  });
  if (!model) return <Screen><StateCard title="Forecast amount exceeds the supported range" detail="Review the recorded expenses for this month." /></Screen>;
  const estimate = model.estimate;
  const hasFutureDays = model.remainingDays > 0;
  const pastMonths = Object.keys(snapshot.months).filter(value => value < month).sort().slice(-3);
  const categoryName = (key: string) => snapshot.categories.find(category => category.id === key)?.name ?? 'Uncategorized';
  const labels = model.actual.trend.map(bucket => shortDate(bucket.date));
  if (estimate && hasFutureDays) labels.push(...Array.from({ length: model.remainingDays }, (_, index) => shortDate(shiftDay(today, index + 1))));
  return <Screen>
    <Label variant="section">{monthLabel(month)}</Label>
    <Label variant="muted">Recorded through {today} · Asia/Kolkata</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <Metric label="Recorded net expenses" amount={model.actual.netExpense} />
      {estimate && <Metric label="Estimated month-end net expenses" amount={estimate.projected} tone="accent" />}
      {model.budget && <Metric label="Monthly overall budget" amount={model.budget.limit} />}
    </View>
    {!estimate ? <StateCard title="Insufficient spending history"
      detail={'The forecast needs seven observed calendar days and purchases on two distinct days. So far, ' +
        model.observedDays + ' observed days and ' + model.spendingDays + ' purchase days.'} /> : <>
      <Card><Label variant="section">Recorded and projected spending</Label>
        <TrendChart labels={labels} series={[
          { label: 'Cumulative net expenses', values: model.trend, color: colors.action },
          ...(hasFutureDays ? [{ label: 'Estimated month-end', values: [
            ...model.trend.slice(0, -1).map(() => undefined), model.trend.at(-1),
            ...Array.from({ length: model.remainingDays - 1 }, () => undefined), estimate.projected,
          ], color: colors.secondary, dashed: true }] : []),
        ]} />
      </Card>
      <Card tinted>
        <Label variant="section">Month-end estimate</Label>
        <DataRow label="Average daily rate used"><Amount paise={estimate.rate} /></DataRow>
        <DataRow label="Lower spending scenario"><Amount paise={estimate.low} /></DataRow>
        <DataRow label="Higher spending scenario"><Amount paise={estimate.high} /></DataRow>
        {estimate.remaining === undefined ? <Label variant="muted">Set an overall budget to compare it with the forecast.</Label> :
          <>
            <DataRow label={estimate.remaining < 0 ? 'Projected overspending' : 'Projected remaining budget'}>
              <Amount paise={Math.abs(estimate.remaining)} tone={estimate.remaining < 0 ? 'expense' : 'accent'} />
            </DataRow>
            <ProgressBar value={estimate.projected / model.budget!.limit} label="Projected budget use" warning={estimate.remaining < 0} />
            {estimate.remaining < 0 && <Warning>Estimated spending exceeds the monthly budget.</Warning>}
          </>}
      </Card>
      <Card><Label variant="section">Category projections</Label>
        {estimate.categories.map(row => <View key={row.key}>
          <DataRow label={categoryName(row.key) + ' · projected'}><Amount paise={row.forecast} /></DataRow>
          <Label variant="muted">Recorded <Amount paise={row.net} /></Label>
        </View>)}
      </Card>
    </>}
    <Card><Label variant="section">Upcoming recorded obligations</Label>
      <Label variant="muted">Shown separately as context. The estimate uses recorded spending and does not add these amounts again.</Label>
      {model.upcoming.length ? model.upcoming.map(event => <DataRow key={event.type + event.id + event.date}
        label={event.title + ' · ' + shortDate(event.date)}><Amount paise={event.amount!} /></DataRow>) :
        <Label variant="muted">No eligible unpaid obligations remain in this month.</Label>}
      <Button secondary label="Open financial calendar" onPress={() => router.push('/calendar')} />
    </Card>
    <Card><Label variant="section">Completed months</Label>
      {pastMonths.length ? pastMonths.map(value =>
        <DataRow key={value} label={monthLabel(value)}><Amount paise={snapshot.months[value].expense} /></DataRow>) :
        <Label variant="muted">No prior fixture months with recorded activity.</Label>}
    </Card>
    <Card><Label variant="section">Forecast assumptions</Label>
      <Label variant="muted">Extends each category’s nonnegative net daily spending rate across the rest of the month. Already posted refunds remain in recorded net expenses.</Label>
      <Label variant="muted">The scenarios apply 75% and 125% of the future daily rates. They show sensitivity to spending changes and carry no probability estimate.</Label>
    </Card>
  </Screen>;
}
