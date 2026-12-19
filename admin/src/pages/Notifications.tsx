import { run } from '../parse';
import { when, useLoad, View } from '../ui';

type N = { id: string; at: string; recipient: string; type: string; title: string; message: string; status: string; receipt: string; readAt: string | null };

/** A7: Notification history with delivery status and Expo receipts. */
export function Notifications() {
  const load = useLoad(() => run<{ notifications: N[] }>('adminNotifications'));
  return (
    <>
      <h1>Notification history</h1>
      <View load={load} empty={(d) => d.notifications.length === 0}>
        {(d) => (
          <table>
            <thead><tr><th>When</th><th>To</th><th>Type</th><th>Title</th><th>Push</th><th>Receipt</th><th>Read</th></tr></thead>
            <tbody>
              {d.notifications.map((n) => (
                <tr key={n.id}>
                  <td>{when(n.at)}</td><td>{n.recipient}</td><td>{n.type}</td><td title={n.message}>{n.title}</td>
                  <td><span className={`tag ${n.status === 'sent' ? 'teal' : n.status === 'failed' ? 'coral' : ''}`}>{n.status}</span></td>
                  <td className="small">{n.receipt}</td><td>{n.readAt ? 'yes' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </View>
    </>
  );
}
