import React from 'react';

function Table({ headers, rows, caption, className = '', responsive = true }) {
  const renderHeader = () => (
    <thead>
      <tr>
        {headers.map((header, index) => (
          <th key={index} scope="col">{header}</th>
        ))}
      </tr>
    </thead>
  );

  const renderBody = () => (
    <tbody>
      {rows.map((row, rowIndex) => (
        <tr key={rowIndex}>
          {row.map((cell, cellIndex) => {
            const cellProps = typeof cell === 'object' && cell !== null ? cell : { children: cell };
            const Tag = cellProps.tag || 'td';
            const { children, 'data-label': dataLabel, ...rest } = cellProps;
            return (
              <Tag key={cellIndex} data-label={dataLabel || headers[cellIndex]} {...rest}>
                {children}
              </Tag>
            );
          })}
        </tr>
      ))}
    </tbody>
  );

  const tableClass = `table-scroll${responsive ? ' responsive-ledger' : ''} ${className}`.trim();

  return (
    <div className={tableClass} tabIndex={0} role="region" aria-label={caption}>
      <table>
        <caption className="sr-only">{caption}</caption>
        {renderHeader()}
        {renderBody()}
      </table>
    </div>
  );
}

function TableRow({ cells, rowClass = '' }) {
  return (
    <tr className={rowClass}>
      {cells.map((cell, index) => {
        const cellProps = typeof cell === 'object' && cell !== null ? cell : { children: cell };
        const Tag = cellProps.tag || 'td';
        const { children, 'data-label': dataLabel, ...rest } = cellProps;
        return <Tag key={index} data-label={dataLabel} {...rest}>{children}</Tag>;
      })}
    </tr>
  );
}

function TableCell({ children, label, tag = 'td', ...props }) {
  return <tag data-label={label} {...props}>{children}</tag>;
}

export { Table, TableRow, TableCell };
export default Table;