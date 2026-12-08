import { AlertTriangle, Check, CircleHelp, Copy, X } from 'lucide-react';
import { categoryLabels, type ValidationResult } from '../validation';

export const MCA_MASTER_DATA =
  'https://www.mca.gov.in/content/mca/global/en/mca/master-data/MDS.html';

const statusIcons = { recognised: Check, review: AlertTriangle, invalid: X, unknown: CircleHelp };

function Details({ row }: { row: ValidationResult }) {
  return (
    <details className="details">
      <summary aria-label={'Details for line ' + row.line}>
        Details{row.errors.length > 0 && ' (' + row.errors.length + ')'}
      </summary>
      <dl className="definition">
        <div>
          <dt>Original input</dt>
          <dd className="original">
            <bdi>{row.original}</bdi>
          </dd>
        </div>
        <div>
          <dt>Industry code</dt>
          <dd>{row.details.industry}</dd>
        </div>
        <div>
          <dt>Registration or LLP identifier</dt>
          <dd>{row.details.registration}</dd>
        </div>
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
          <strong>Code notes</strong>
          <ul>
            {row.warnings.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </>
      )}
      {row.unrecognisedCodes.length > 0 && (
        <a href={MCA_MASTER_DATA}>Verify codes in MCA master data</a>
      )}
    </details>
  );
}

function FieldLabel({ children }: { children: string }) {
  return (
    <span className="card-label" aria-hidden="true">
      {children}
    </span>
  );
}

function FieldValue({ value, kind }: { value: string; kind: ValidationResult['kind'] }) {
  if (kind === 'LLPIN') {
    return (
      <>
        <span title={value} aria-hidden="true">
          —
        </span>
        <span className="sr-only">{value}</span>
      </>
    );
  }
  return <span>{value}</span>;
}

export default function ResultsTable({
  rows,
  copy,
}: {
  rows: readonly ValidationResult[];
  copy: (identifier: string) => Promise<void>;
}) {
  return (
    <table className="result-table" role="table">
      <caption className="sr-only">Identifier validation results</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">
            Identifier
          </th>
          <th scope="col" role="columnheader">
            Format result
          </th>
          <th scope="col" role="columnheader">
            Entity and classification
          </th>
          <th scope="col" role="columnheader">
            Listing
          </th>
          <th scope="col" role="columnheader">
            State
          </th>
          <th scope="col" role="columnheader">
            Year
          </th>
          <th scope="col" role="columnheader">
            Details
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row) => {
          const Icon = statusIcons[row.category];
          return (
            <tr role="row" key={row.line}>
              <td role="cell" className="result-id">
                <span className="result-muted">Line {row.line}</span>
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
              <td role="cell" className="result-status">
                <span className={'badge ' + row.category}>
                  <Icon size={15} aria-hidden="true" />
                  {categoryLabels[row.category]}
                </span>
                {row.unrecognisedCodes.length > 0 && (
                  <div className="result-muted result-note">
                    {row.unrecognisedCodes.join(' · ')}
                  </div>
                )}
                {row.warnings.length > 0 && row.unrecognisedCodes.length === 0 && (
                  <div className="result-muted result-note">Historical or alternate code</div>
                )}
                {row.duplicateOf !== null && (
                  <div className="result-muted result-note">
                    Duplicate of line {row.duplicateOf}
                  </div>
                )}
              </td>
              <td role="cell" className="result-entity">
                <FieldLabel>Entity and classification</FieldLabel>
                <div className="result-muted">
                  {row.kind === 'CIN'
                    ? 'Company · CIN'
                    : row.kind === 'LLPIN'
                      ? 'LLP · LLPIN'
                      : 'Unknown entity'}
                </div>
                {row.details.companyType !== '—' && <div>{row.details.companyType}</div>}
              </td>
              <td role="cell" className="result-field">
                <FieldLabel>Listing</FieldLabel>
                <FieldValue value={row.details.listing} kind={row.kind} />
              </td>
              <td role="cell" className="result-field">
                <FieldLabel>State</FieldLabel>
                <FieldValue value={row.details.state} kind={row.kind} />
              </td>
              <td role="cell" className="result-field">
                <FieldLabel>Year</FieldLabel>
                <FieldValue value={row.details.year} kind={row.kind} />
              </td>
              <td role="cell" className="result-details">
                <Details row={row} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
