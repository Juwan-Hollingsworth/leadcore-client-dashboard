import { Users, Calendar, AlertTriangle, TrendingUp } from 'lucide-react';
import { useData } from '../context/DataContext';
import { MetricCard } from '../components/dashboard/MetricCard';
import { RecentLeads } from '../components/dashboard/RecentLeads';

export function Dashboard() {
  const { metrics, leads } = useData();

  const recentLeads = leads.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Leads Processed"
          value={metrics.totalLeads}
          subtitle="All time"
          icon={Users}
          trend={{ value: 12, positive: true }}
        />
        <MetricCard
          title="Appointments Booked"
          value={metrics.appointmentsBooked}
          subtitle="This month"
          icon={Calendar}
          variant="success"
          trend={{ value: 8, positive: true }}
        />
        <MetricCard
          title="Human Escalations"
          value={metrics.escalationsRequired}
          subtitle="Requires follow-up"
          icon={AlertTriangle}
          variant="warning"
        />
        <MetricCard
          title="Conversion Rate"
          value={`${metrics.conversionRate}%`}
          subtitle="Leads to bookings"
          icon={TrendingUp}
          trend={{ value: 3.2, positive: true }}
        />
      </div>

      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200">
          <h2 className="text-lg font-semibold text-neutral-900">Recent Activity</h2>
          <p className="text-sm text-neutral-500">Latest leads and conversations</p>
        </div>
        <RecentLeads leads={recentLeads} />
      </div>
    </div>
  );
}
