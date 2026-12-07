import { useState } from 'react';
import { BookOpen, MousePointer2 } from 'lucide-react';

const cin = [
  {
    value: 'U',
    label: 'Listing status',
    position: 'Character 1',
    meaning: 'U stands for unlisted. A listed company uses L in this position.',
  },
  {
    value: '62010',
    label: 'Industry code',
    position: 'Characters 2–6',
    meaning: 'These five digits record the industry classification assigned to the company.',
  },
  {
    value: 'KA',
    label: 'State or union territory',
    position: 'Characters 7–8',
    meaning: 'KA is the state code for Karnataka.',
  },
  {
    value: '2021',
    label: 'Incorporation year',
    position: 'Characters 9–12',
    meaning: 'This four-digit segment gives the year of incorporation, here 2021.',
  },
  {
    value: 'PTC',
    label: 'Company type',
    position: 'Characters 13–15',
    meaning: 'PTC identifies a private limited company in this example.',
  },
  {
    value: '123456',
    label: 'Registration number',
    position: 'Characters 16–21',
    meaning: 'The last six digits give the registration number. Leading zeroes are significant.',
  },
];
const llpin = [
  {
    value: 'AAB',
    label: 'Letter series',
    position: 'Characters 1–3',
    meaning:
      'The three letters identify a series. State, year, industry and listing status are not encoded in LLPIN.',
  },
  {
    value: '-',
    label: 'Separator',
    position: 'Character 4',
    meaning: 'Use a plain hyphen between the three letters and four digits.',
  },
  {
    value: '2048',
    label: 'Serial digits',
    position: 'Characters 5–8',
    meaning:
      'Keep all four digits, including leading zeroes. The full eight-character value identifies the LLP.',
  },
];

export default function FormatGuide() {
  const [format, setFormat] = useState<'CIN' | 'LLPIN'>('CIN');
  const [selected, setSelected] = useState(0);
  const segments = format === 'CIN' ? cin : llpin;
  const active = segments[selected];
  return (
    <aside id="format-guide" className="guide panel" aria-labelledby="guide-heading" tabIndex={-1}>
      <div className="guide-heading">
        <h2 id="guide-heading">
          <BookOpen aria-hidden="true" />
          Format guide
        </h2>
        <div className="format-switch" role="group" aria-label="Identifier format">
          {(['CIN', 'LLPIN'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={format === option}
              onClick={() => {
                setFormat(option);
                setSelected(0);
              }}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <div className="diagram">
        <p className="diagram-heading">
          {format === 'CIN' ? 'Corporate Identity Number' : 'LLP Identification Number'}
        </p>
        <div className="segments" role="group" aria-label={`Explore the sample ${format}`}>
          {segments.map((segment, i) => (
            <button
              className={`segment segment-${i}`}
              type="button"
              aria-pressed={selected === i}
              aria-label={`${segment.value}, ${segment.label}`}
              key={segment.label}
              onClick={() => setSelected(i)}
            >
              {segment.value}
            </button>
          ))}
        </div>
        <p className="diagram-hint">
          <MousePointer2 size={13} aria-hidden="true" /> Select a segment to explore
        </p>
      </div>
      <div className="segment-detail" aria-live="polite" aria-atomic="true">
        <div>
          <span className="guide-key">{active.value}</span>
          <strong>{active.label}</strong>
        </div>
        <p>{active.meaning}</p>
        <small>
          {active.position} of {format === 'CIN' ? '21' : '8'} <span aria-hidden="true">·</span>{' '}
          Synthetic example
        </small>
      </div>
    </aside>
  );
}
