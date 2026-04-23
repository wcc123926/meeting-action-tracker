(function() {
    'use strict';

    // 常量定义
    const STORAGE_KEY = 'action-items';
    const STATUS_MAP = {
        'not-started': { label: '未开始', class: 'status-not-started' },
        'in-progress': { label: '进行中', class: 'status-in-progress' },
        'completed': { label: '已完成', class: 'status-completed' }
    };

    // 状态管理
    const state = {
        actionItems: [],
        currentId: null,
        selectedId: null,
        isSaving: false,
        isDeleting: false,
        filters: {
            assignee: '',
            status: ''
        }
    };

    // DOM元素引用
    const elements = {
        loadingState: document.getElementById('loading-state'),
        emptyState: document.getElementById('empty-state'),
        actionItemList: document.getElementById('action-item-list'),
        editorSection: document.getElementById('editor-section'),
        editorTitle: document.getElementById('editor-title'),
        actionForm: document.getElementById('action-form'),
        addBtn: document.getElementById('add-btn'),
        closeEditor: document.getElementById('close-editor'),
        cancelBtn: document.getElementById('cancel-btn'),
        submitBtn: document.getElementById('submit-btn'),
        savingOverlay: document.getElementById('saving-overlay'),
        saveError: document.getElementById('save-error'),
        saveErrorMessage: document.getElementById('save-error-message'),
        deleteModal: document.getElementById('delete-modal'),
        cancelDelete: document.getElementById('cancel-delete'),
        confirmDelete: document.getElementById('confirm-delete'),
        toast: document.getElementById('toast'),
        toastMessage: document.getElementById('toast-message'),
        filterAssignee: document.getElementById('filter-assignee'),
        filterStatus: document.getElementById('filter-status'),
        formTitle: document.getElementById('form-title'),
        formAssignee: document.getElementById('form-assignee'),
        formDeadline: document.getElementById('form-deadline'),
        formStatus: document.getElementById('form-status'),
        formDescription: document.getElementById('form-description'),
        titleError: document.getElementById('title-error'),
        assigneeError: document.getElementById('assignee-error'),
        deadlineError: document.getElementById('deadline-error')
    };

    // 工具函数
    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    function formatDate(dateString) {
        if (!dateString) return '';
        const date = new Date(dateString);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function formatDateTime(timestamp) {
        if (!timestamp) return '';
        const date = new Date(timestamp);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hour = String(date.getHours()).padStart(2, '0');
        const minute = String(date.getMinutes()).padStart(2, '0');
        return `${year}-${month}-${day} ${hour}:${minute}`;
    }

    function showToast(message, type = 'success') {
        elements.toastMessage.textContent = message;
        elements.toast.className = `toast ${type}`;
        
        setTimeout(() => {
            elements.toast.classList.add('hidden');
        }, 3000);
    }

    function isOverdue(deadline) {
        if (!deadline) return false;
        const deadlineDate = new Date(deadline);
        deadlineDate.setHours(0, 0, 0, 0);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return deadlineDate < today;
    }

    // 本地存储操作
    function saveToStorage() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state.actionItems));
            return true;
        } catch (error) {
            console.error('保存到本地存储失败:', error);
            return false;
        }
    }

    function loadFromStorage() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                state.actionItems = JSON.parse(stored);
            }
            return true;
        } catch (error) {
            console.error('从本地存储加载失败:', error);
            return false;
        }
    }

    // 数据操作
    function addActionItem(item) {
        const newItem = {
            id: generateId(),
            title: item.title,
            assignee: item.assignee,
            deadline: item.deadline,
            status: item.status || 'not-started',
            description: item.description || '',
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        state.actionItems.unshift(newItem);
        saveToStorage();
        return newItem;
    }

    function updateActionItem(id, updates) {
        const index = state.actionItems.findIndex(item => item.id === id);
        if (index !== -1) {
            state.actionItems[index] = {
                ...state.actionItems[index],
                ...updates,
                updatedAt: Date.now()
            };
            saveToStorage();
            return state.actionItems[index];
        }
        return null;
    }

    function deleteActionItem(id) {
        const index = state.actionItems.findIndex(item => item.id === id);
        if (index !== -1) {
            state.actionItems.splice(index, 1);
            saveToStorage();
            return true;
        }
        return false;
    }

    function getActionItemById(id) {
        return state.actionItems.find(item => item.id === id);
    }

    function getFilteredItems() {
        return state.actionItems.filter(item => {
            if (state.filters.assignee && item.assignee !== state.filters.assignee) {
                return false;
            }
            if (state.filters.status && item.status !== state.filters.status) {
                return false;
            }
            return true;
        });
    }

    // 视图更新
    function showLoading() {
        elements.loadingState.classList.remove('hidden');
        elements.emptyState.classList.add('hidden');
        elements.actionItemList.classList.add('hidden');
    }

    function showList() {
        const filteredItems = getFilteredItems();
        
        elements.loadingState.classList.add('hidden');
        
        if (filteredItems.length === 0) {
            elements.emptyState.classList.remove('hidden');
            elements.actionItemList.classList.add('hidden');
        } else {
            elements.emptyState.classList.add('hidden');
            elements.actionItemList.classList.remove('hidden');
        }
    }

    function updateAssigneeFilterOptions() {
        const assignees = [...new Set(state.actionItems.map(item => item.assignee))].sort();
        
        const currentValue = elements.filterAssignee.value;
        
        elements.filterAssignee.innerHTML = '<option value="">全部</option>';
        
        assignees.forEach(assignee => {
            const option = document.createElement('option');
            option.value = assignee;
            option.textContent = assignee;
            if (assignee === currentValue) {
                option.selected = true;
            }
            elements.filterAssignee.appendChild(option);
        });
        
        if (currentValue && !assignees.includes(currentValue)) {
            elements.filterAssignee.value = '';
            state.filters.assignee = '';
        }
    }

    function renderList() {
        showList();
        
        const filteredItems = getFilteredItems();
        elements.actionItemList.innerHTML = '';

        filteredItems.forEach(item => {
            const statusInfo = STATUS_MAP[item.status] || STATUS_MAP['not-started'];
            const overdue = item.status !== 'completed' && isOverdue(item.deadline);
            
            const listItem = document.createElement('div');
            listItem.className = `action-item ${item.id === state.selectedId ? 'selected' : ''}`;
            listItem.dataset.id = item.id;
            
            listItem.innerHTML = `
                <div class="action-item-row">
                    <div style="flex: 1; min-width: 0;">
                        <div class="action-item-header">
                            <h3 class="action-item-title" ${overdue ? 'style="color: var(--danger-color);"' : ''}>${escapeHtml(item.title)}</h3>
                            <span class="action-item-status ${statusInfo.class}">
                                ${statusInfo.label}
                            </span>
                        </div>
                        <div class="action-item-meta">
                            <div class="meta-item">
                                <span class="meta-label">负责人:</span>
                                <span class="meta-value">${escapeHtml(item.assignee)}</span>
                            </div>
                            <div class="meta-item">
                                <span class="meta-label">截止:</span>
                                <span class="meta-value" ${overdue ? 'style="color: var(--danger-color); font-weight: 600;"' : ''}>
                                    ${formatDate(item.deadline)}
                                    ${overdue ? ' (已逾期)' : ''}
                                </span>
                            </div>
                            <div class="meta-item">
                                <span class="meta-label">更新:</span>
                                <span class="meta-value">${formatDateTime(item.updatedAt)}</span>
                            </div>
                        </div>
                    </div>
                    <div class="action-item-actions">
                        <button class="action-btn edit" data-action="edit" data-id="${item.id}" title="编辑">✏️</button>
                        <button class="action-btn delete" data-action="delete" data-id="${item.id}" title="删除">🗑️</button>
                    </div>
                </div>
            `;

            elements.actionItemList.appendChild(listItem);
        });

        updateAssigneeFilterOptions();
    }

    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // 编辑区操作
    function openEditor(id = null) {
        state.currentId = id;
        elements.saveError.classList.add('hidden');
        clearErrors();

        if (id) {
            const item = getActionItemById(id);
            if (item) {
                elements.editorTitle.textContent = '编辑行动项';
                elements.formTitle.value = item.title;
                elements.formAssignee.value = item.assignee;
                elements.formDeadline.value = item.deadline;
                elements.formStatus.value = item.status;
                elements.formDescription.value = item.description || '';
            }
        } else {
            elements.editorTitle.textContent = '新建行动项';
            elements.actionForm.reset();
            elements.formStatus.value = 'not-started';
        }

        elements.editorSection.classList.remove('hidden');
        elements.formTitle.focus();
    }

    function closeEditor() {
        state.currentId = null;
        elements.editorSection.classList.add('hidden');
        elements.actionForm.reset();
        clearErrors();
        elements.saveError.classList.add('hidden');
    }

    function clearErrors() {
        elements.titleError.classList.add('hidden');
        elements.assigneeError.classList.add('hidden');
        elements.deadlineError.classList.add('hidden');
        elements.formTitle.classList.remove('error');
        elements.formAssignee.classList.remove('error');
        elements.formDeadline.classList.remove('error');
    }

    function validateForm() {
        let isValid = true;
        clearErrors();

        if (!elements.formTitle.value.trim()) {
            elements.titleError.classList.remove('hidden');
            elements.formTitle.classList.add('error');
            isValid = false;
        }

        if (!elements.formAssignee.value) {
            elements.assigneeError.classList.remove('hidden');
            elements.formAssignee.classList.add('error');
            isValid = false;
        }

        if (!elements.formDeadline.value) {
            elements.deadlineError.classList.remove('hidden');
            elements.formDeadline.classList.add('error');
            isValid = false;
        }

        return isValid;
    }

    async function submitForm() {
        if (state.isSaving) return;
        if (!validateForm()) return;

        state.isSaving = true;
        elements.savingOverlay.classList.remove('hidden');
        elements.saveError.classList.add('hidden');
        elements.submitBtn.disabled = true;

        const formData = {
            title: elements.formTitle.value.trim(),
            assignee: elements.formAssignee.value,
            deadline: elements.formDeadline.value,
            status: elements.formStatus.value,
            description: elements.formDescription.value.trim()
        };

        try {
            await new Promise(resolve => setTimeout(resolve, 500));

            let success;
            if (state.currentId) {
                success = updateActionItem(state.currentId, formData);
                if (success) {
                    showToast('更新成功');
                }
            } else {
                success = addActionItem(formData);
                if (success) {
                    showToast('创建成功');
                }
            }

            if (success) {
                renderList();
                closeEditor();
            } else {
                throw new Error('保存失败');
            }
        } catch (error) {
            console.error('保存错误:', error);
            elements.saveErrorMessage.textContent = '保存失败，请重试';
            elements.saveError.classList.remove('hidden');
            showToast('保存失败', 'error');
        } finally {
            state.isSaving = false;
            elements.savingOverlay.classList.add('hidden');
            elements.submitBtn.disabled = false;
        }
    }

    // 删除操作
    let deleteTargetId = null;

    function openDeleteModal(id) {
        deleteTargetId = id;
        elements.deleteModal.classList.remove('hidden');
    }

    function closeDeleteModal() {
        deleteTargetId = null;
        elements.deleteModal.classList.add('hidden');
    }

    async function confirmDeleteItem() {
        if (state.isDeleting || !deleteTargetId) return;

        state.isDeleting = true;
        elements.confirmDelete.disabled = true;
        elements.confirmDelete.textContent = '删除中...';

        try {
            await new Promise(resolve => setTimeout(resolve, 300));

            const success = deleteActionItem(deleteTargetId);
            if (success) {
                if (state.currentId === deleteTargetId) {
                    closeEditor();
                }
                if (state.selectedId === deleteTargetId) {
                    state.selectedId = null;
                }
                renderList();
                showToast('删除成功');
            } else {
                throw new Error('删除失败');
            }
        } catch (error) {
            console.error('删除错误:', error);
            showToast('删除失败', 'error');
        } finally {
            state.isDeleting = false;
            elements.confirmDelete.disabled = false;
            elements.confirmDelete.textContent = '删除';
            closeDeleteModal();
        }
    }

    // 事件监听
    function initEventListeners() {
        elements.addBtn.addEventListener('click', () => {
            openEditor();
        });

        elements.closeEditor.addEventListener('click', closeEditor);
        elements.cancelBtn.addEventListener('click', closeEditor);

        elements.actionForm.addEventListener('submit', (e) => {
            e.preventDefault();
            submitForm();
        });

        elements.filterAssignee.addEventListener('change', (e) => {
            state.filters.assignee = e.target.value;
            renderList();
        });

        elements.filterStatus.addEventListener('change', (e) => {
            state.filters.status = e.target.value;
            renderList();
        });

        elements.actionItemList.addEventListener('click', (e) => {
            const target = e.target.closest('[data-action]');
            if (target) {
                e.stopPropagation();
                const id = target.dataset.id;
                const action = target.dataset.action;

                if (action === 'edit') {
                    state.selectedId = id;
                    openEditor(id);
                    renderList();
                } else if (action === 'delete') {
                    openDeleteModal(id);
                }
                return;
            }

            const listItem = e.target.closest('.action-item');
            if (listItem) {
                const id = listItem.dataset.id;
                state.selectedId = id;
                openEditor(id);
                renderList();
            }
        });

        elements.cancelDelete.addEventListener('click', closeDeleteModal);
        elements.confirmDelete.addEventListener('click', confirmDeleteItem);

        elements.deleteModal.addEventListener('click', (e) => {
            if (e.target === elements.deleteModal) {
                closeDeleteModal();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (!elements.deleteModal.classList.contains('hidden')) {
                    closeDeleteModal();
                } else if (!elements.editorSection.classList.contains('hidden')) {
                    closeEditor();
                }
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                if (!elements.editorSection.classList.contains('hidden')) {
                    e.preventDefault();
                    submitForm();
                }
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
                e.preventDefault();
                openEditor();
            }
        });

        elements.formTitle.addEventListener('input', () => {
            if (elements.formTitle.classList.contains('error')) {
                elements.titleError.classList.add('hidden');
                elements.formTitle.classList.remove('error');
            }
        });

        elements.formAssignee.addEventListener('change', () => {
            if (elements.formAssignee.classList.contains('error')) {
                elements.assigneeError.classList.add('hidden');
                elements.formAssignee.classList.remove('error');
            }
        });

        elements.formDeadline.addEventListener('change', () => {
            if (elements.formDeadline.classList.contains('error')) {
                elements.deadlineError.classList.add('hidden');
                elements.formDeadline.classList.remove('error');
            }
        });
    }

    // 初始化
    async function init() {
        showLoading();
        initEventListeners();

        await new Promise(resolve => setTimeout(resolve, 300));

        const success = loadFromStorage();
        
        if (!success) {
            showToast('加载数据失败', 'error');
        }

        renderList();
    }

    init();
})();
