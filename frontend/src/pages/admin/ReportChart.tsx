import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReportResult } from '../../api/types';

export const COLORS = {
  completed: '#1c1c1c',
  planned: '#9a9a9a',
  noShow: '#a70000',
  cancelled: '#e3e3e3',
  primary: '#1c1c1c',
  line: '#a70000',
};

const axis = { fontSize: 12, fill: '#7a7a7a' };

/** Візуалізація будь-якого з трьох звітів (вибір графіка за типом звіту). */
export function ReportChart({ report, height = 320 }: { report: ReportResult; height?: number }) {
  if (report.type === 'appointments-count') {
    const byDoctor = report.params.groupBy === 'doctor';
    return (
      <ResponsiveContainer width="100%" height={byDoctor ? Math.max(height, report.rows.length * 38) : height}>
        <BarChart data={report.rows} layout={byDoctor ? 'vertical' : 'horizontal'} margin={{ left: byDoctor ? 40 : 0, right: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
          {byDoctor ? (
            <>
              <XAxis type="number" tick={axis} />
              <YAxis type="category" dataKey="label" width={190} tick={axis} />
            </>
          ) : (
            <>
              <XAxis dataKey="label" tick={axis} minTickGap={8} />
              <YAxis tick={axis} allowDecimals={false} />
            </>
          )}
          <Tooltip />
          <Legend />
          <Bar isAnimationActive={false} dataKey="completed" name="Завершено" stackId="a" fill={COLORS.completed} />
          <Bar isAnimationActive={false} dataKey="planned" name="Заплановано" stackId="a" fill={COLORS.planned} />
          <Bar isAnimationActive={false} dataKey="noShow" name="Неявки" stackId="a" fill={COLORS.noShow} />
          <Bar isAnimationActive={false} dataKey="cancelled" name="Скасовано" stackId="a" fill={COLORS.cancelled} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (report.type === 'doctor-workload') {
    return (
      <ResponsiveContainer width="100%" height={Math.max(height, report.rows.length * 38)}>
        <BarChart data={report.rows} layout="vertical" margin={{ left: 40, right: 24 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
          <XAxis type="number" domain={[0, 100]} unit="%" tick={axis} />
          <YAxis type="category" dataKey="doctorName" width={210} tick={axis} />
          <Tooltip formatter={(v) => [`${v}%`, 'Завантаженість']} />
          <Bar isAnimationActive={false} dataKey="utilization" name="Завантаженість, %" fill={COLORS.primary} radius={[0, 2, 2, 0]} label={{ position: 'right', fontSize: 12, fill: '#1d1d1f', formatter: (v: unknown) => `${v}%` }} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={report.rows} margin={{ right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
        <XAxis dataKey="label" tick={axis} minTickGap={8} />
        <YAxis yAxisId="l" tick={axis} allowDecimals={false} />
        <YAxis yAxisId="r" orientation="right" tick={axis} />
        <Tooltip />
        <Legend />
        <Bar isAnimationActive={false} yAxisId="l" dataKey="count" name="Нових пацієнтів" fill={COLORS.primary} radius={[2, 2, 0, 0]} />
        <Line isAnimationActive={false} yAxisId="r" dataKey="cumulative" name="Усього пацієнтів" stroke={COLORS.line} strokeWidth={2} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
