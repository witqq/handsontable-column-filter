/**
 * Column Filter Plugin for Handsontable 6.x (free version)
 * Adds Excel-like dropdown filter with checkboxes to column headers
 *
 * @author Mike
 * @license MIT
 */

const ColumnFilterPlugin = (Handsontable) => {
  const BasePlugin = Handsontable.plugins.BasePlugin;

  class ColumnFilter extends BasePlugin {
    constructor(hotInstance) {
      super(hotInstance);

      this.originalData = [];
      this.filters = {};
      this.dropdownEl = null;
      this.activeColumn = null;
      this.columns = [];

      this.onHeaderClick = this.onHeaderClick.bind(this);
      this.onDocumentClick = this.onDocumentClick.bind(this);
    }

    isEnabled() {
      return !!this.hot.getSettings().columnFilter;
    }

    enablePlugin() {
      if (this.enabled) return;

      this.originalData = this.hot.getSourceData().map(row => ({ ...row }));
      this.columns = this.hot.getSettings().columns || [];

      this.initFilters();
      this.createDropdown();

      this.addHook('afterGetColHeader', (col, TH) => this.onAfterGetColHeader(col, TH));
      this.addHook('afterRender', () => this.attachHeaderListeners());

      document.addEventListener('mousedown', this.onDocumentClick);

      super.enablePlugin();
    }

    disablePlugin() {
      document.removeEventListener('mousedown', this.onDocumentClick);
      this.removeDropdown();
      super.disablePlugin();
    }

    initFilters() {
      const colCount = this.hot.countCols();
      for (let col = 0; col < colCount; col++) {
        const uniqueValues = this.getUniqueValues(col);
        this.filters[col] = new Set(uniqueValues);
      }
    }

    getColProp(colIndex) {
      if (this.columns && this.columns[colIndex] && this.columns[colIndex].data) {
        return this.columns[colIndex].data;
      }
      return colIndex;
    }

    getUniqueValues(colIndex) {
      const values = new Set();
      const colProp = this.getColProp(colIndex);
      this.originalData.forEach(row => {
        const val = typeof colProp === 'string' ? row[colProp] : row[colProp];
        if (val !== undefined && val !== null) {
          values.add(val);
        }
      });
      return Array.from(values).sort();
    }

    isColumnFiltered(colIndex) {
      if (!this.originalData.length) return false;
      const allValues = this.getUniqueValues(colIndex);
      const selectedValues = this.filters[colIndex];
      return selectedValues && selectedValues.size < allValues.length;
    }

    onAfterGetColHeader(col, TH) {
      if (col < 0 || !this.enabled) return;

      const span = TH.querySelector('.colHeader');
      if (!span) return;

      const oldBtn = span.querySelector('.ht-filter-btn');
      if (oldBtn) oldBtn.remove();

      const isFiltered = this.isColumnFiltered(col);
      const btn = document.createElement('button');
      btn.className = 'ht-filter-btn' + (isFiltered ? ' ht-filter-btn--active' : '');
      btn.setAttribute('data-col', col);
      btn.innerHTML = '▼';
      btn.type = 'button';

      span.style.display = 'flex';
      span.style.alignItems = 'center';
      span.style.justifyContent = 'space-between';
      span.appendChild(btn);
    }

    attachHeaderListeners() {
      if (!this.hot || !this.hot.rootElement) return;
      const buttons = this.hot.rootElement.querySelectorAll('.ht-filter-btn');
      buttons.forEach(btn => {
        btn.removeEventListener('click', this.onHeaderClick);
        btn.addEventListener('click', this.onHeaderClick);
      });
    }

    onHeaderClick(e) {
      e.stopPropagation();
      e.stopImmediatePropagation();
      e.preventDefault();

      const col = parseInt(e.target.getAttribute('data-col'));
      const rect = e.target.getBoundingClientRect();

      this.showDropdown(col, rect.left, rect.bottom);

      return false;
    }

    createDropdown() {
      if (this.dropdownEl) return;
      this.dropdownEl = document.createElement('div');
      this.dropdownEl.className = 'ht-filter-dropdown';
      this.dropdownEl.style.display = 'none';
      document.body.appendChild(this.dropdownEl);
    }

    removeDropdown() {
      if (this.dropdownEl && this.dropdownEl.parentNode) {
        this.dropdownEl.parentNode.removeChild(this.dropdownEl);
      }
      this.dropdownEl = null;
    }

    showDropdown(colIndex, left, top) {
      this.activeColumn = colIndex;
      const uniqueValues = this.getUniqueValues(colIndex);
      const selectedValues = this.filters[colIndex] || new Set();

      let html = `
        <div class="ht-filter-dropdown__actions">
          <button data-action="all">Select All</button>
          <button data-action="none">Clear</button>
        </div>
        <div class="ht-filter-dropdown__options">
      `;

      uniqueValues.forEach(value => {
        const checked = selectedValues.has(value) ? 'checked' : '';
        const displayValue = String(value);
        html += `
          <label class="ht-filter-dropdown__option">
            <input type="checkbox" data-value="${this.escapeHtml(displayValue)}" ${checked}>
            <span>${this.escapeHtml(displayValue)}</span>
          </label>
        `;
      });

      html += '</div>';
      this.dropdownEl.innerHTML = html;

      this.dropdownEl.style.left = left + 'px';
      this.dropdownEl.style.top = top + 'px';
      this.dropdownEl.style.display = 'block';

      this.dropdownEl.querySelector('[data-action="all"]').onclick = () => this.selectAll();
      this.dropdownEl.querySelector('[data-action="none"]').onclick = () => this.selectNone();

      this.dropdownEl.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        cb.onchange = () => this.toggleValue(cb.getAttribute('data-value'));
      });
    }

    hideDropdown() {
      if (this.dropdownEl) {
        this.dropdownEl.style.display = 'none';
      }
      this.activeColumn = null;
    }

    onDocumentClick(e) {
      if (this.dropdownEl &&
          !this.dropdownEl.contains(e.target) &&
          !e.target.classList.contains('ht-filter-btn')) {
        this.hideDropdown();
      }
    }

    toggleValue(value) {
      const col = this.activeColumn;
      if (col === null) return;

      const uniqueValues = this.getUniqueValues(col);
      const originalValue = uniqueValues.find(v => String(v) === value);

      if (this.filters[col].has(originalValue)) {
        this.filters[col].delete(originalValue);
      } else {
        this.filters[col].add(originalValue);
      }

      this.applyFilters();
    }

    selectAll() {
      const col = this.activeColumn;
      if (col === null) return;

      this.filters[col] = new Set(this.getUniqueValues(col));
      this.updateDropdownCheckboxes();
      this.applyFilters();
    }

    selectNone() {
      const col = this.activeColumn;
      if (col === null) return;

      this.filters[col] = new Set();
      this.updateDropdownCheckboxes();
      this.applyFilters();
    }

    updateDropdownCheckboxes() {
      const col = this.activeColumn;
      if (!this.dropdownEl || col === null) return;

      const selectedValues = this.filters[col];
      this.dropdownEl.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        const value = cb.getAttribute('data-value');
        const uniqueValues = this.getUniqueValues(col);
        const originalValue = uniqueValues.find(v => String(v) === value);
        cb.checked = selectedValues.has(originalValue);
      });
    }

    applyFilters() {
      const filteredData = this.originalData.filter(row => {
        return Object.keys(this.filters).every(colIndex => {
          const colProp = this.getColProp(parseInt(colIndex));
          const cellValue = typeof colProp === 'string' ? row[colProp] : row[colProp];
          const filterSet = this.filters[colIndex];
          return filterSet.size === 0 || filterSet.has(cellValue);
        });
      });

      this.hot.loadData(filteredData);

      const settings = this.hot.getSettings().columnFilter;
      if (settings && typeof settings.onFilter === 'function') {
        settings.onFilter(filteredData.length, this.originalData.length);
      }
    }

    /**
     * Reset all filters to show all data
     */
    resetFilters() {
      this.initFilters();
      this.applyFilters();
    }

    /**
     * Get current filter state
     * @returns {Object} Filter state by column index
     */
    getFilterState() {
      const state = {};
      Object.keys(this.filters).forEach(col => {
        state[col] = Array.from(this.filters[col]);
      });
      return state;
    }

    /**
     * Set filter state
     * @param {Object} state - Filter state by column index
     */
    setFilterState(state) {
      Object.keys(state).forEach(col => {
        this.filters[col] = new Set(state[col]);
      });
      this.applyFilters();
    }

    escapeHtml(text) {
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }

    destroy() {
      this.removeDropdown();
      document.removeEventListener('mousedown', this.onDocumentClick);
      super.destroy();
    }
  }

  Handsontable.plugins.registerPlugin('columnFilter', ColumnFilter);

  return ColumnFilter;
};

// Auto-register if Handsontable is available globally
if (typeof window !== 'undefined' && window.Handsontable) {
  ColumnFilterPlugin(window.Handsontable);
}

export default ColumnFilterPlugin;
