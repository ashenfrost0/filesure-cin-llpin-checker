import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clipboard,
  Download,
  FileCheck2,
  FileUp,
  ListChecks,
  LockKeyhole,
  Search,
  ShieldCheck,
} from 'lucide-react';
import FormatGuide from './components/FormatGuide';
import ResultsTable, { MCA_MASTER_DATA } from './components/ResultsTable';
import { exportCsv, exportReport, importIdentifiers } from './io';
import {
  countIdentifiers,
  MAX_INPUT_LENGTH,
  summarizeResults,
  validateBatch,
  type ValidationResult,
} from './validation';

const sample =
  'L17110MH1973PLC019786\nU62010KA2021PTC123456\nAAA-1234\nAAA2048\n u62010ka2021ptc123456 \nU62010ZZ2021XYZ123456';
const pageSize = 20;
const emptyBatch: readonly ValidationResult[] = [];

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
    setRows(null);
    setNotice('');
    setValidationNotice('');
    if (value.length > MAX_INPUT_LENGTH) {
      setError(
        'Use at most 100,000 characters. Split the remaining identifiers into another batch.',
      );
      return false;
    }
    setInput(value);
    setError('');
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
    const version = inputVersion.current;
    try {
      await navigator.clipboard.writeText(value);
      if (version === inputVersion.current) setNotice('Identifier copied.');
    } catch {
      if (version === inputVersion.current)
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
      if (version === inputVersion.current) {
        setRows(null);
        setNotice('');
        setValidationNotice('');
        setError(issue instanceof Error ? issue.message : 'Could not read this file.');
      }
    }
  }

  const batch = rows ?? emptyBatch;
  const totals = useMemo(() => summarizeResults(batch), [batch]);
  const metrics = [
    ['Total', totals.total],
    ['Recognised formats', totals.recognised],
    ['Verify codes', totals.review],
    ['Invalid formats', totals.invalid],
    ['Companies', totals.companies],
    ['LLPs', totals.llps],
    ['Duplicates', totals.duplicates],
  ] as const;
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = batch.filter((row) => {
      const matchesFilter =
        filter === 'all' ||
        filter === row.category ||
        (filter === 'invalid' && !row.valid) ||
        (filter === 'duplicates' && row.duplicateOf !== null) ||
        filter === row.kind;
      return (
        matchesFilter &&
        (!query ||
          [row.normalized, row.original, row.kind, ...Object.values(row.details)].some((value) =>
            value.toLowerCase().includes(query),
          ))
      );
    });
    if (sort === 'identifier')
      matches.sort((a, b) => a.normalized.localeCompare(b.normalized, 'en-IN'));
    if (sort === 'invalid') matches.sort((a, b) => Number(a.valid) - Number(b.valid));
    return matches;
  }, [batch, filter, search, sort]);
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
              <strong>Format validation only.</strong> Use{' '}
              <a href={MCA_MASTER_DATA}>MCA master data</a> to verify existence, current status or
              unfamiliar codes.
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
              Enter one CIN or LLPIN per line, or import a UTF-8 TXT or CSV file.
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
              <span>1,000 identifiers per batch</span>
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
                  if (updateInput(sample)) setNotice('Assignment examples and test inputs loaded.');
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
              <LockKeyhole size={15} aria-hidden="true" /> Identifiers stay in this browser tab and
              clear on reload.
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
          {rows && (
            <p className="result-explanation">
              Exports include the entire batch. Invalid totals include unknown types. LLPINs omit
              listing, state and year.
            </p>
          )}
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
                    <option value="recognised">Recognised formats</option>
                    <option value="review">Verify codes</option>
                    <option value="unknown">Unknown identifier type</option>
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
                  <ResultsTable rows={visible} copy={copy} />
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
        <a href={MCA_MASTER_DATA}>MCA master data</a>
      </footer>
    </>
  );
}
