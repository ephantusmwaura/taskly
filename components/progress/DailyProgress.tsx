'use client';

import { useState } from 'react';
import { CheckCircle2, Clock3, History, Sparkles } from 'lucide-react';
import { localDateKey } from '@/lib/tasks';
import type { CompletionRecord } from '@/lib/types';

type DailyProgressProps = {
  completionHistory: CompletionRecord[];
};

function completionDay(value: string): string {
  return localDateKey(new Date(value));
}

function displayDay(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function DailyProgress({ completionHistory }: DailyProgressProps) {
  const today = localDateKey();
  const [selectedDate, setSelectedDate] = useState(today);

  const selected = completionHistory
    .filter((item) => completionDay(item.completedAt) === selectedDate)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const startDay = localDateKey(start);

  const lastSevenDays = completionHistory.filter((item) => {
    const day = completionDay(item.completedAt);
    return day >= startDay && day <= today;
  }).length;

  return (
    <section className="progress-view fade-in" aria-label="Daily progress">
      <div className="section-title-row progress-title-row">
        <div>
          <div className="eyebrow section-eyebrow">
            <span className="eyebrow-line" />
            A LOOK BACK
          </div>
          <h2>
            Daily progress <span className="task-total">{selected.length}</span>
          </h2>
          <p className="progress-intro">A quiet record of the work you have completed.</p>
        </div>

        <div className="progress-date-actions">
          <label className="progress-date-control">
            <span>Choose a day</span>
            <input
              aria-label="Choose a day"
              type="date"
              value={selectedDate}
              max={today}
              onChange={(event) => setSelectedDate(event.target.value || today)}
            />
          </label>
          {selectedDate !== today && (
            <button className="text-button" onClick={() => setSelectedDate(today)}>
              Today
            </button>
          )}
        </div>
      </div>

      <div className="progress-stat-grid">
        <article className="progress-stat-card">
          <span className="progress-stat-icon">
            <CheckCircle2 size={17} />
          </span>
          <span className="progress-stat-label">SELECTED DAY</span>
          <strong>{selected.length}</strong>
          <span className="progress-stat-foot">
            {selected.length === 1 ? 'task completed' : 'tasks completed'}
          </span>
        </article>

        <article className="progress-stat-card">
          <span className="progress-stat-icon">
            <Clock3 size={17} />
          </span>
          <span className="progress-stat-label">LAST 7 DAYS</span>
          <strong>{lastSevenDays}</strong>
          <span className="progress-stat-foot">completed this week</span>
        </article>

        <article className="progress-stat-card">
          <span className="progress-stat-icon">
            <History size={17} />
          </span>
          <span className="progress-stat-label">ALL TIME</span>
          <strong>{completionHistory.length}</strong>
          <span className="progress-stat-foot">completion events saved</span>
        </article>
      </div>

      <div className="progress-history-panel">
        <div className="progress-history-heading">
          <div>
            <h3>{selectedDate === today ? 'Completed today' : displayDay(selectedDate)}</h3>
            <p>
              {selected.length
                ? 'Your completed tasks for this day.'
                : 'The completion history for this day is empty.'}
            </p>
          </div>
          <span className="history-date-label">
            <Sparkles size={14} /> {selected.length}{' '}
            {selected.length === 1 ? 'completion' : 'completions'}
          </span>
        </div>

        {selected.length ? (
          <ol className="completion-list">
            {selected.map((item) => (
              <li className="completion-item" key={item.id}>
                <span className="completion-check">
                  <CheckCircle2 size={17} />
                </span>
                <div className="completion-copy">
                  <strong>{item.title}</strong>
                  <span>
                    {item.projectName || 'Unassigned project'} · {item.priority}
                  </span>
                </div>
                <time dateTime={item.completedAt}>
                  {new Date(item.completedAt).toLocaleTimeString(undefined, {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </time>
              </li>
            ))}
          </ol>
        ) : (
          <div className="progress-empty">
            <div className="empty-ornament">
              <History size={21} />
            </div>
            <h3>No completions for this day</h3>
            <p>When you complete a task, it will be kept here—even if you later delete that task.</p>
          </div>
        )}
      </div>
    </section>
  );
}
