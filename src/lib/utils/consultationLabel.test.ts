import { describe, expect, it } from 'vitest';
import {
  consultationLabel,
  formatConsultationWhen,
  isAutoConsultationTitle,
} from './consultationLabel';

const NOW = new Date(2026, 11, 19, 15, 0, 0);
const at = (day: number, hour: number, minute: number) => new Date(2026, 11, day, hour, minute).getTime();
const AUTO = 'Consultation with Sample_A - 12/18/2026 10:35 AM';

describe('consultation labels', () => {
  it('recognises the auto-generated title only', () => {
    expect(isAutoConsultationTitle(AUTO)).toBe(true);
    expect(isAutoConsultationTitle('Questions about my sleep')).toBe(false);
    expect(isAutoConsultationTitle('Consultation notes')).toBe(false);
  });

  it('formats today, yesterday and older days', () => {
    expect(formatConsultationWhen(at(19, 11, 31), NOW, 'en-US')).toBe('Today, 11:31 AM');
    expect(formatConsultationWhen(at(18, 10, 35), NOW, 'en-US')).toBe('Yesterday, 10:35 AM');
    expect(formatConsultationWhen(at(10, 9, 5), NOW, 'en-US')).toBe('Dec 10, 9:05 AM');
    expect(formatConsultationWhen(0, NOW, 'en-US')).toBe('');
  });

  it('gives two same-titled consultations different first lines', () => {
    const a = consultationLabel({ title: AUTO, timestamp: at(18, 10, 35), messages: [] }, NOW, 'en-US');
    const b = consultationLabel({ title: AUTO, timestamp: at(19, 11, 31), messages: [] }, NOW, 'en-US');
    expect(a.primary).not.toBe(b.primary);
    expect(a.secondary).toBe('No questions yet');
    expect(b.primary).toBe('Today, 11:31 AM');
  });

  it('previews the first question and shortens a long one', () => {
    const long = 'What should I eat and avoid given everything in my results, including the medicine notes?';
    const label = consultationLabel(
      {
        title: AUTO,
        timestamp: at(19, 11, 31),
        messages: [{ role: 'system', content: 'note' }, { role: 'user', content: long }],
      },
      NOW,
      'en-US',
    );
    expect(label.secondary.endsWith('…')).toBe(true);
    expect(label.secondary.length).toBeLessThanOrEqual(56);
  });

  it('keeps a title the reader typed and shows the time under it', () => {
    const label = consultationLabel({ title: 'Sleep questions', timestamp: at(19, 11, 31), messages: [] }, NOW, 'en-US');
    expect(label).toEqual({ primary: 'Sleep questions', secondary: 'Today, 11:31 AM', autoTitled: false });
  });
});
