import { useRef, useState } from 'react';
import {
  BookOpen,
  Clipboard,
  Copy,
  Download,
  FileCheck2,
  FileUp,
  ListChecks,
  LockKeyhole,
  Search,
  ShieldCheck,
} from 'lucide-react';
import FormatGuide from './components/FormatGuide';
import { exportCsv, exportReport, importIdentifiers } from './io';
import {
  countIdentifiers,
  MAX_INPUT_LENGTH,
  validateBatch,
  type ValidationResult,
} from './validation';

const sample =
  'L17110MH1973PLC019001\nU62010KA2021PTC123456\nAAB-2048\nAAA2048\n u62010ka2021ptc123456 ';
const pageSize = 20;
const fields = [
  ['Listing status', 'listing'],
  ['Industry code', 'industry'],
  ['State or union territory', 'state'],
  ['Incorporation year', 'year'],
  ['Company type', 'companyType'],
  ['Registration or LLP identifier', 'registration'],
] as const;

function Details({ row }: { row: ValidationResult }) {
  return (
    <details className="details">
      <summary aria-label={'Details for line ' + row.line}>
        Details{row.errors.length > 0 && ' (' + row.errors.length + ')'}
      </summary>
      <dl className="definition">
        <dt>Original input</dt>
        <dd className="original">
          <bdi>{row.original}</bdi>
        </dd>
        {fields.map(([title, key]) => (
          <div key={key}>
            <dt>{title}</dt>
            <dd>
              <bdi>{row.details[key]}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {row.normalizedChanged && <p>Normalised ASCII letter case or surrounding spaces and tabs.</p>}
      {row.duplicateOf !== null && <p>Duplicate of line {row.duplicateOf}.</p>}
      {row.errors.length > 0 && (
        <>
          <strong>Errors</strong>
          <ul>
            {row.errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </>
      )}
      {row.warnings.length > 0 && (
        <>
          <strong>Warnings</strong>
          <ul>
            {row.warnings.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}

export default function App() {
  const [input, setInput] = useState('');
  const [rows, setRows] = useState<ValidationResult[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [validationNotice, setValidationNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('line');
  const [page, setPage] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const inputVersion = useRef(0);

  function updateInput(value: string) {
    inputVersion.current += 1;
    if (value.length > MAX_INPUT_LENGTH) {
      setError(
        'Use at most 100,000 characters. Split the remaining identifiers into another batch.',
      );
      return false;
    }
    setInput(value);
    setRows(null);
    setError('');
    setNotice('');
    setValidationNotice('');
    return true;
  }

  function check() {
    inputVersion.current += 1;
    const result = validateBatch(input);
    setError(result.error ?? '');
    setRows(result.error ? null : result.results);
    setPage(0);
    setSearch('');
    setFilter('all');
    setSort('line');
    setValidationNotice(result.error ? '' : 'Checked ' + result.results.length + ' identifiers.');
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice('Identifier copied.');
    } catch {
      setNotice('Clipboard access is unavailable. Select the text and copy it manually.');
    }
  }

  async function paste() {
    const version = ++inputVersion.current;
    try {
      const text = await navigator.clipboard.readText();
      if (version === inputVersion.current && updateInput(text))
        setNotice('Pasted from clipboard.');
    } catch {
      if (version === inputVersion.current)
        setNotice('Paste directly into the input using your keyboard or device menu.');
    }
  }

  async function load(upload: File) {
    const version = ++inputVersion.current;
    try {
      const text = await importIdentifiers(upload);
      if (version === inputVersion.current && updateInput(text))
        setNotice('File imported. Choose Validate to check the identifiers.');
    } catch (issue) {
      if (version === inputVersion.current)
        setError(issue instanceof Error ? issue.message : 'Could not read this file.');
    }
  }

  const batch = rows ?? [];
  const valid = batch.filter((row) => row.valid).length;
  const metrics = [
    ['Total', batch.length],
    ['Valid formats', valid],
    ['Invalid formats', batch.length - valid],
    ['Companies', batch.filter((row) => row.kind === 'CIN').length],
    ['LLPs', batch.filter((row) => row.kind === 'LLPIN').length],
    ['Duplicates', batch.filter((row) => row.duplicateOf !== null).length],
  ] as const;
  const query = search.trim().toLowerCase();
  const filtered = batch.filter((row) => {
    const matchesFilter =
      filter === 'all' ||
      (filter === 'valid' && row.valid) ||
      (filter === 'invalid' && !row.valid) ||
      (filter === 'duplicates' && row.duplicateOf !== null) ||
      filter === row.kind;
    return (
      matchesFilter &&
      [row.normalized, row.original, ...Object.values(row.details)].some((value) =>
        value.toLowerCase().includes(query),
      )
    );
  });
  if (sort === 'identifier')
    filtered.sort((a, b) => a.normalized.localeCompare(b.normalized, 'en-IN'));
  if (sort === 'invalid') filtered.sort((a, b) => Number(a.valid) - Number(b.valid));
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);

  return (
    <>
      <a className="skip" href="#identifiers">
        Skip to identifiers
      </a>
      <header className="top">
        <div className="wrap top-inner">
          <a className="brand" href="#main">
            <span>
              <FileCheck2 aria-hidden="true" />
            </span>
            FileSure <small>Internship demo</small>
          </a>
          <a className="top-link" href="#format-guide">
            <BookOpen size={17} aria-hidden="true" /> <span>Format guide</span>
          </a>
        </div>
      </header>
      <main id="main" className="wrap">
        <section className="intro" aria-labelledby="page-title">
          <h1 id="page-title">FileSure CIN &amp; LLPIN Checker</h1>
          <p>
            Check Indian company and LLP identifiers in bulk. Inspect the fields encoded in each one
            and see where a format needs correction.
          </p>
          <div className="scope">
            <ShieldCheck size={19} aria-hidden="true" />
            <span>
              <strong>Format validation only.</strong> Use MCA master data to verify an entity’s
              existence or current status.
            </span>
          </div>
        </section>
        <div className="work-grid">
          <form
            className="panel input-panel"
            onSubmit={(event) => {
              event.preventDefault();
              check();
            }}
          >
            <h2>
              <ListChecks size={22} aria-hidden="true" /> Check identifiers
            </h2>
            <label htmlFor="identifiers">CINs and LLPINs</label>
            <p className="muted hint" id="input-hint">
              One identifier per line. You can mix both formats.
            </p>
            <textarea
              id="identifiers"
              name="identifiers"
              aria-describedby={'input-hint' + (error ? ' input-error' : '')}
              aria-invalid={Boolean(error)}
              spellCheck={false}
              autoComplete="off"
              value={input}
              onChange={(event) => updateInput(event.target.value)}
              placeholder={'U62010KA2021PTC123456\nAAB-2048'}
            />
            <div className="input-meta">
              <span>{countIdentifiers(input).toLocaleString('en-IN')} identifiers</span>
              <span>Up to 1,000 per batch</span>
            </div>
            {error && (
              <p id="input-error" className="error" role="alert">
                {error}
              </p>
            )}
            <div className="controls">
              {navigator.clipboard && (
                <button type="button" onClick={() => void paste()}>
                  <Clipboard size={16} aria-hidden="true" /> Paste
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (updateInput(sample)) setNotice('Synthetic samples loaded.');
                }}
              >
                Load samples
              </button>
              <button type="button" onClick={() => file.current?.click()}>
                <FileUp size={16} aria-hidden="true" /> Import
              </button>
              <input
                type="file"
                ref={file}
                hidden
                accept=".txt,.csv"
                onChange={(event) => {
                  const upload = event.currentTarget.files?.[0];
                  if (upload) void load(upload);
                  event.currentTarget.value = '';
                }}
              />
              <button type="button" onClick={() => updateInput('')} disabled={!input && !error}>
                Clear
              </button>
              <button className="primary" type="submit">
                Validate
              </button>
            </div>
            <p className="privacy">
              <LockKeyhole size={15} aria-hidden="true" /> Identifiers stay in your browser.
            </p>
          </form>
          <FormatGuide />
        </div>
        <div className="sr-only" role="status">
          {validationNotice}
        </div>
        <p className={notice ? 'notice' : 'sr-only'} role="status">
          {notice}
        </p>
        <section className="results" aria-labelledby="results-heading">
          <div className="results-header">
            <h2 id="results-heading">Validation results</h2>
            {rows && (
              <div className="controls">
                <button type="button" onClick={() => exportCsv(batch)}>
                  <Download size={16} aria-hidden="true" /> Export CSV
                </button>
                <button type="button" onClick={() => exportReport(batch)}>
                  <Download size={16} aria-hidden="true" /> Export report
                </button>
              </div>
            )}
          </div>
          <dl className="metrics">
            {metrics.map(([label, count]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{rows ? count : '—'}</dd>
              </div>
            ))}
          </dl>
          {!rows ? (
            <div className="empty panel">
              <FileCheck2 size={28} aria-hidden="true" />
              <p>Results will appear here after you validate a batch.</p>
            </div>
          ) : (
            <div className="panel result-panel">
              <div className="toolbar">
                <label className="search">
                  <span>Search results</span>
                  <span className="search-inner">
                    <Search size={17} aria-hidden="true" />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setPage(0);
                      }}
                      placeholder="Identifier, state or type"
                    />
                  </span>
                </label>
                <label>
                  <span>Filter</span>
                  <select
                    value={filter}
                    onChange={(event) => {
                      setFilter(event.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="all">All results</option>
                    <option value="valid">Valid formats</option>
                    <option value="invalid">Invalid formats</option>
                    <option value="CIN">Companies</option>
                    <option value="LLPIN">LLPs</option>
                    <option value="duplicates">Duplicates</option>
                  </select>
                </label>
                <label>
                  <span>Sort by</span>
                  <select
                    value={sort}
                    onChange={(event) => {
                      setSort(event.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="line">Input order</option>
                    <option value="identifier">Identifier A–Z</option>
                    <option value="invalid">Invalid first</option>
                  </select>
                </label>
              </div>
              {visible.length === 0 ? (
                <p className="empty">No results match your search and filter.</p>
              ) : (
                <>
                  <table className="result-table">
                    <caption className="sr-only">Identifier validation results</caption>
                    <thead>
                      <tr>
                        <th scope="col">Line</th>
                        <th scope="col">Normalised identifier</th>
                        <th scope="col">Format</th>
                        <th scope="col">Classification</th>
                        <th scope="col">Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((row) => (
                        <tr key={row.line}>
                          <td data-label="Line">{row.line}</td>
                          <td data-label="Identifier">
                            <div className="identifier">
                              <bdi>{row.normalized}</bdi>
                              <button
                                type="button"
                                className="icon-button"
                                aria-label={'Copy identifier on line ' + row.line}
                                onClick={() => void copy(row.normalized)}
                              >
                                <Copy size={15} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                          <td data-label="Format">
                            <span className={row.valid ? 'badge good' : 'badge bad'}>
                              {row.valid ? 'Valid format' : 'Invalid format'}
                            </span>
                          </td>
                          <td data-label="Classification">
                            {row.kind === 'CIN'
                              ? 'Company · CIN'
                              : row.kind === 'LLPIN'
                                ? 'LLP · LLPIN'
                                : 'Unknown'}
                          </td>
                          <td>
                            <Details row={row} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="pagination">
                    <span aria-live="polite">
                      {page * pageSize + 1}–{Math.min((page + 1) * pageSize, filtered.length)} of{' '}
                      {filtered.length}
                    </span>
                    <div className="controls">
                      <button type="button" onClick={() => setPage(page - 1)} disabled={page === 0}>
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() => setPage(page + 1)}
                        disabled={(page + 1) * pageSize >= filtered.length}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </main>
      <footer className="wrap footer">
        <span>FileSure internship assignment demonstration</span>
        <a href="https://www.mca.gov.in/content/mca/global/en/mca/master-data/MDS.html">
          MCA master data
        </a>
      </footer>
    </>
  );
}
