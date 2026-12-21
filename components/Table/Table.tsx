import React from 'react';
import { useExpanded, useTable } from 'react-table';

const Table = ({ columns, data }: any) => {
  const { getTableProps, getTableBodyProps, headerGroups, rows, prepareRow } =
    useTable({ columns, data }, useExpanded);

  return (
    <table {...getTableProps()} className="border-0">
      <thead>
        {headerGroups.map((headerGroup) => {
          const { key: headerGroupKey, ...headerGroupProps } =
            headerGroup.getHeaderGroupProps();

          return (
            <tr
              key={headerGroupKey}
              {...headerGroupProps}
              className="p-2 text-center border-2 bg-gray-200"
            >
              {headerGroup.headers.map((column) => {
                // Вытаскиваем key отдельно, чтобы не передавать его через spread
                const { key: columnKey, ...columnProps } =
                  column.getHeaderProps();

                return (
                  <th
                    key={columnKey}
                    {...columnProps}
                    className="p-2 text-center border-2 border-white"
                  >
                    {column.render('Header')}
                  </th>
                );
              })}
            </tr>
          );
        })}
      </thead>
      <tbody {...getTableBodyProps()}>
        {rows.map((row) => {
          prepareRow(row);
          const { key: rowKey, ...rowProps } = row.getRowProps();

          return (
            <tr key={rowKey} {...rowProps}>
              {row.cells.map((cell) => {
                const { key: cellKey, ...cellProps } = cell.getCellProps();

                return (
                  <td
                    key={cellKey}
                    {...cellProps}
                    className="p-2 text-right border-2 bg-gray-50 border-white"
                  >
                    {cell.render('Cell')}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

export default Table;
