// класс задач
class TaskManager {
    constructor() {
        this.tasks = this.loadFromStorage() || [];
        this.currentFilter = 'all';
        this.editingTaskId = null;
    }

    generateId = () => Date.now().toString(36) + Math.random().toString(36).substring(2);
    
    saveToStorage = () => localStorage.setItem('todoTasks', JSON.stringify(this.tasks));
    
    loadFromStorage = () => {
        const saved = localStorage.getItem('todoTasks');
        return saved ? JSON.parse(saved) : null;
    }

    getFilteredTasks = () => {
        const { tasks, currentFilter } = this;
        const filters = {
            active: t => !t.completed,
            completed: t => t.completed,
            all: () => true
        };
        return tasks.filter(filters[currentFilter] || filters.all);
    }

    getActiveCount = () => this.tasks.filter(t => !t.completed).length;

    addTask = (text) => {
        const trimmed = text.trim();
        if (!trimmed) return false;
        
        this.tasks.push({
            id: this.generateId(),
            text: trimmed,
            completed: false
        });
        this.saveToStorage();
        return true;
    }

    deleteTask = (id) => {
        this.tasks = this.tasks.filter(t => t.id !== id);
        if (this.editingTaskId === id) this.editingTaskId = null;
        this.saveToStorage();
    }

    toggleTask = (id) => {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            this.saveToStorage();
        }
    }

    editTask = (id, newText) => {
        const task = this.tasks.find(t => t.id === id);
        if (!task) return;
        
        const trimmed = newText.trim();
        if (trimmed === '') {
            this.deleteTask(id);
        } else {
            task.text = trimmed;
            this.saveToStorage();
        }
        this.editingTaskId = null;
    }

    clearCompleted = () => {
        this.tasks = this.tasks.filter(t => !t.completed);
        this.saveToStorage();
    }

    setFilter = (filter) => { this.currentFilter = filter; }
    setEditingTask = (id) => { this.editingTaskId = id; }
    
    // Метод для перемещения задачи
    reorderTasks = (fromIndex, toIndex) => {
        if (fromIndex === toIndex) return;
        
        const [movedTask] = this.tasks.splice(fromIndex, 1);
        this.tasks.splice(toIndex, 0, movedTask);
        this.saveToStorage();
    }
}

// управление темой
class ThemeManager {
    constructor() {
        this.currentTheme = 'light';
        this.loadSaved();
    }

    setTheme = (theme) => {
        this.currentTheme = theme;
        document.body.classList.remove('light-theme', 'dark-theme');
        document.body.classList.add(`${theme}-theme`);
        localStorage.setItem('todoTheme', theme);
    }

    toggleTheme = () => {
        this.setTheme(this.currentTheme === 'light' ? 'dark' : 'light');
    }

    loadSaved = () => {
        const saved = localStorage.getItem('todoTheme');
        this.setTheme(saved === 'dark' ? 'dark' : 'light');
    }
}


// управление интерфейсом  
class UIManager {
    constructor(taskManager, themeManager) {
        this.taskManager = taskManager;
        this.themeManager = themeManager;
        this.draggedItem = null;
        this.dragOverItem = null;
        
        this.elements = {
            tasksList: document.getElementById('tasksList'),
            taskInput: document.getElementById('taskInput'),
            addBtn: document.getElementById('addTaskBtn'),
            filterBtns: document.querySelectorAll('.filter-btn'),
            clearBtn: document.getElementById('clearCompletedBtn'),
            themeBtn: document.getElementById('themeToggle'),
            activeCount: document.getElementById('activeCount')
        };

        this.init();
    }

    escapeHtml = (str) => {
        return str.replace(/[&<>]/g, (m) => {
            const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
            return escapes[m];
        });
    }

    showError = () => {
        const { taskInput } = this.elements;
        taskInput.classList.add('error');
        taskInput.placeholder = 'Поле не может быть пустым!';
        setTimeout(() => this.resetError(), 2000);
    }

    resetError = () => {
        const { taskInput } = this.elements;
        taskInput.classList.remove('error');
        taskInput.placeholder = 'Что нужно сделать?';
    }

    updateCounter = () => {
        const count = this.taskManager.getActiveCount();
        this.elements.activeCount.textContent = count;
    }

    updateActiveFilter = () => {
        const { filterBtns } = this.elements;
        const { currentFilter } = this.taskManager;
        
        filterBtns.forEach(btn => {
            const filter = btn.getAttribute('data-filter');
            btn.classList.toggle('active', filter === currentFilter);
        });
    }

    renderTasks = () => {
        const { tasksList } = this.elements;
        const filtered = this.taskManager.getFilteredTasks();
        const { editingTaskId } = this.taskManager;

        if (filtered.length === 0) {
            tasksList.innerHTML = `
                <div class="empty-message">
                    <i class="fa-regular fa-smile-wink"></i>
                    <p>Задач пока нет</p>
                    <small>Добавьте свою первую задачу!</small>
                </div>
            `;
            this.updateCounter();
            return;
        }

        const html = filtered.map(({ id, text, completed }) => {
            const isEditing = editingTaskId === id;
            const escapedText = this.escapeHtml(text);
            
            return `
                <div class="task-item ${completed ? 'completed-task' : 'active-task'} ${isEditing ? 'editing' : ''}" 
                     data-task-id="${id}"
                     draggable="true">
                    <span class="task-check ${completed ? 'completed-check' : ''}" data-action="toggle">
                        ${completed ? '<i class="fa-solid fa-check"></i>' : ''}
                    </span>
                    <span class="task-text ${completed ? 'completed-text' : ''}" data-action="edit">
                        ${escapedText}
                    </span>
                    <input type="text" class="edit-input" value="${escapedText}" data-action="save-edit">
                    <button class="delete-task" data-action="delete" title="Удалить задачу">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            `;
        }).join('');

        tasksList.innerHTML = html;
        this.updateCounter();
        
        // Добавляем обработчики drag and drop после рендеринга
        this.initDragAndDrop();

        // Фокус на поле редактирования
        if (editingTaskId) {
            const editInput = document.querySelector(`.task-item[data-task-id="${editingTaskId}"] .edit-input`);
            editInput?.focus();
            editInput?.select();
        }
    }

    // Инициализация drag and drop
    initDragAndDrop = () => {
        const taskItems = document.querySelectorAll('.task-item');
        
        taskItems.forEach(item => {
            // Отключаем drag and drop для элементов в режиме редактирования
            if (item.classList.contains('editing')) {
                item.setAttribute('draggable', 'false');
                return;
            }
            
            item.setAttribute('draggable', 'true');
            
            item.addEventListener('dragstart', this.handleDragStart);
            item.addEventListener('dragend', this.handleDragEnd);
            item.addEventListener('dragover', this.handleDragOver);
            item.addEventListener('dragleave', this.handleDragLeave);
            item.addEventListener('drop', this.handleDrop);
        });
    }

    handleDragStart = (e) => {
        const taskItem = e.target.closest('.task-item');
        if (!taskItem || taskItem.classList.contains('editing')) {
            e.preventDefault();
            return false;
        }
        
        this.draggedItem = taskItem;
        taskItem.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', taskItem.dataset.taskId);
        
        // Для Firefox
        e.dataTransfer.setDragImage(taskItem, 20, 20);
    }

    handleDragEnd = (e) => {
        const taskItem = e.target.closest('.task-item');
        if (taskItem) {
            taskItem.classList.remove('dragging');
        }
        
        // Удаляем все классы drag-over
        document.querySelectorAll('.task-item').forEach(item => {
            item.classList.remove('drag-over', 'drag-over-before');
        });
        
        this.draggedItem = null;
        this.dragOverItem = null;
    }

    handleDragOver = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        
        const targetItem = e.target.closest('.task-item');
        if (!targetItem || targetItem === this.draggedItem) return;
        
        // Удаляем предыдущие классы
        if (this.dragOverItem && this.dragOverItem !== targetItem) {
            this.dragOverItem.classList.remove('drag-over', 'drag-over-before');
        }
        
        // Определяем, куда вставлять (до или после)
        const rect = targetItem.getBoundingClientRect();
        const mouseY = e.clientY;
        const middleY = rect.top + rect.height / 2;
        
        if (mouseY < middleY) {
            targetItem.classList.add('drag-over-before');
            targetItem.classList.remove('drag-over');
        } else {
            targetItem.classList.add('drag-over');
            targetItem.classList.remove('drag-over-before');
        }
        
        this.dragOverItem = targetItem;
    }

    handleDragLeave = (e) => {
        const targetItem = e.target.closest('.task-item');
        if (targetItem) {
            targetItem.classList.remove('drag-over', 'drag-over-before');
        }
        if (this.dragOverItem === targetItem) {
            this.dragOverItem = null;
        }
    }

    handleDrop = (e) => {
        e.preventDefault();
        
        const targetItem = e.target.closest('.task-item');
        if (!targetItem || !this.draggedItem || targetItem === this.draggedItem) {
            this.handleDragEnd(e);
            return;
        }
        
        // Получаем индексы задач
        const allTasks = Array.from(document.querySelectorAll('.task-item:not(.editing)'));
        const draggedIndex = allTasks.indexOf(this.draggedItem);
        let targetIndex = allTasks.indexOf(targetItem);
        
        // Определяем, вставлять до или после
        const rect = targetItem.getBoundingClientRect();
        const mouseY = e.clientY;
        const middleY = rect.top + rect.height / 2;
        
        if (mouseY > middleY) {
            targetIndex++;
        }
        
        if (draggedIndex < targetIndex) {
            targetIndex--;
        }
        
        // Получаем текущий список всех задач (не отфильтрованный)
        const allTasksData = this.taskManager.tasks;
        
        // Находим ID перемещаемой задачи
        const draggedTaskId = this.draggedItem.dataset.taskId;
        const draggedTaskDataIndex = allTasksData.findIndex(t => t.id === draggedTaskId);
        
        // Перемещаем задачу в массиве
        const [movedTask] = allTasksData.splice(draggedTaskDataIndex, 1);
        const newIndex = Math.min(Math.max(targetIndex, 0), allTasksData.length);
        allTasksData.splice(newIndex, 0, movedTask);
        
        // Сохраняем в localStorage
        this.taskManager.saveToStorage();
        
        // Обновляем отображение
        this.renderTasks();
        
        // Очищаем классы
        this.handleDragEnd(e);
    }

    // обработка событий
    handleAddTask = () => {
        const { taskInput } = this.elements;
        const text = taskInput.value;

        if (!text.trim()) {
            this.showError();
            return;
        }

        if (this.taskManager.addTask(text)) {
            this.renderTasks();
            taskInput.value = '';
            taskInput.focus();
        }
    }

    handleTaskClick = (e) => {
        // Предотвращаем drag and drop при клике на элементы управления
        const target = e.target.closest('[data-action]');
        if (!target) return;

        const taskItem = target.closest('.task-item');
        if (!taskItem) return;

        const taskId = taskItem.dataset.taskId;
        const action = target.dataset.action;

        const actions = {
            toggle: () => {
                this.taskManager.toggleTask(taskId);
                this.renderTasks();
            },
            delete: () => {
                this.taskManager.deleteTask(taskId);
                this.renderTasks();
            }
        };

        actions[action]?.();
        e.stopPropagation();
    }

    handleTaskDoubleClick = (e) => {
        const taskText = e.target.closest('.task-text');
        if (!taskText) return;

        const taskItem = taskText.closest('.task-item');
        if (!taskItem) return;

        // Отключаем drag and drop во время редактирования
        taskItem.setAttribute('draggable', 'false');
        
        this.taskManager.setEditingTask(taskItem.dataset.taskId);
        this.renderTasks();
    }

    handleEditInput = (e) => {
        const target = e.target;
        if (!target.classList.contains('edit-input')) return;

        const taskItem = target.closest('.task-item');
        if (!taskItem) return;

        const taskId = taskItem.dataset.taskId;

        if (e.type === 'keypress' && e.key === 'Enter') {
            e.preventDefault();
            this.taskManager.editTask(taskId, target.value);
            this.renderTasks();
        } else if (e.type === 'blur') {
            setTimeout(() => {
                if (this.taskManager.editingTaskId === taskId) {
                    this.taskManager.editTask(taskId, target.value);
                    this.renderTasks();
                }
            }, 100);
        }
    }

    handleFilter = (filter) => {
        this.taskManager.setFilter(filter);
        this.updateActiveFilter();
        this.renderTasks();
    }

    handleClearCompleted = () => {
        this.taskManager.clearCompleted();
        this.renderTasks();
    }

    handleInput = () => {
        if (this.elements.taskInput.classList.contains('error')) {
            this.resetError();
        }
    }

    // инициализация
    init = () => {
        const { taskInput, addBtn, filterBtns, clearBtn, themeBtn, tasksList } = this.elements;

        this.renderTasks();
        this.updateActiveFilter();

        addBtn.addEventListener('click', this.handleAddTask);
        taskInput.addEventListener('keypress', (e) => e.key === 'Enter' && this.handleAddTask());
        taskInput.addEventListener('input', this.handleInput);
        taskInput.addEventListener('focus', this.resetError);

        tasksList.addEventListener('click', this.handleTaskClick);
        tasksList.addEventListener('dblclick', this.handleTaskDoubleClick);
        tasksList.addEventListener('keypress', this.handleEditInput);
        tasksList.addEventListener('blur', this.handleEditInput, true);

        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => this.handleFilter(btn.dataset.filter));
        });

        clearBtn?.addEventListener('click', this.handleClearCompleted);
        themeBtn?.addEventListener('click', () => this.themeManager.toggleTheme());
    }
}

// запуск
document.addEventListener('DOMContentLoaded', () => {
    const taskManager = new TaskManager();
    const themeManager = new ThemeManager();
    new UIManager(taskManager, themeManager);
});