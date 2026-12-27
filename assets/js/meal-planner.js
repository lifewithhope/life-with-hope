/* ============================================================
   LIFE WITH HOPE - MEAL PLANNER
   Compatible with meal-planner.html and dashboard.js

   Storage:
   plannedRecipes
   lifeWithHopeFoodIntake
   lifeWithHopeFluidIntake
   lifeWithHopeGroceries
   lifeWithHopeInventory
   lifeWithHopeSubstitutions
   lifeWithHopeReminders
   lifeWithHopeMealTemplates
   lifeWithHopeRecipes
   lifeWithHopeWeeklyBudget

   NOTE:
   This version uses localStorage on the same browser/device.
   It dispatches lifeWithHope:mealPlannerUpdated so dashboard.js
   can refresh its Meal Planner records.
============================================================ */

"use strict";

/* ============================================================
   1. STORAGE KEYS
============================================================ */

const STORAGE_KEYS = {
    meals: "plannedRecipes",
    food: "lifeWithHopeFoodIntake",
    fluids: "lifeWithHopeFluidIntake",
    groceries: "lifeWithHopeGroceries",
    inventory: "lifeWithHopeInventory",
    substitutions: "lifeWithHopeSubstitutions",
    reminders: "lifeWithHopeReminders",
    templates: "lifeWithHopeMealTemplates",
    recipes: "lifeWithHopeRecipes",
    budget: "lifeWithHopeWeeklyBudget"
};

/* ============================================================
   2. GENERAL HELPERS
============================================================ */

const $ = (id) => document.getElementById(id);

const today = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const currentTime = () => {
    const date = new Date();

    return `${String(date.getHours()).padStart(2, "0")}:${String(
        date.getMinutes()
    ).padStart(2, "0")}`;
};

function generateId() {
    return (
        Date.now().toString(36) +
        Math.random().toString(36).substring(2, 9)
    );
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
        const characters = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return characters[character];
    });
}

function numberValue(value) {
    const number = Number(value);

    return Number.isFinite(number) ? number : 0;
}

function formatCurrency(value) {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP"
    }).format(numberValue(value));
}

function formatDate(value) {
    if (!value) return "No date";

    const date = new Date(`${value}T00:00:00`);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function getStorage(key, fallback = []) {
    try {
        const value = localStorage.getItem(key);

        if (value === null) return fallback;

        const parsed = JSON.parse(value);

        return parsed ?? fallback;
    } catch (error) {
        console.error(`Unable to read ${key}:`, error);

        return fallback;
    }
}

function saveStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));

        window.dispatchEvent(
            new CustomEvent("lifeWithHope:mealPlannerUpdated", {
                detail: { key }
            })
        );

        return true;
    } catch (error) {
        console.error(`Unable to save ${key}:`, error);

        alert(
            "Unable to save your data. Your browser storage may be full."
        );

        return false;
    }
}

function getMeals() {
    return getStorage(STORAGE_KEYS.meals);
}

function getFoodLogs() {
    return getStorage(STORAGE_KEYS.food);
}

function getFluidLogs() {
    return getStorage(STORAGE_KEYS.fluids);
}

function getGroceries() {
    return getStorage(STORAGE_KEYS.groceries);
}

function getInventory() {
    return getStorage(STORAGE_KEYS.inventory);
}

function getSubstitutions() {
    return getStorage(STORAGE_KEYS.substitutions);
}

function getReminders() {
    return getStorage(STORAGE_KEYS.reminders);
}

function getTemplates() {
    return getStorage(STORAGE_KEYS.templates);
}

function getRecipes() {
    return getStorage(STORAGE_KEYS.recipes);
}

function getBudget() {
    return numberValue(
        getStorage(STORAGE_KEYS.budget, 0)
    );
}

function setButtonLoading(button, loading, text) {
    if (!button) return;

    button.disabled = loading;

    if (text) {
        button.textContent = text;
    }
}

function showEmpty(container, message) {
    if (!container) return;

    container.innerHTML = `
        <div class="empty-message">
            ${escapeHTML(message)}
        </div>
    `;
}

/* ============================================================
   3. INITIALIZE DEFAULT VALUES
============================================================ */

function initializeDefaults() {
    const defaults = [
        STORAGE_KEYS.meals,
        STORAGE_KEYS.food,
        STORAGE_KEYS.fluids,
        STORAGE_KEYS.groceries,
        STORAGE_KEYS.inventory,
        STORAGE_KEYS.substitutions,
        STORAGE_KEYS.reminders,
        STORAGE_KEYS.templates,
        STORAGE_KEYS.recipes
    ];

    defaults.forEach((key) => {
        if (localStorage.getItem(key) === null) {
            localStorage.setItem(key, JSON.stringify([]));
        }
    });

    if (localStorage.getItem(STORAGE_KEYS.budget) === null) {
        localStorage.setItem(STORAGE_KEYS.budget, "0");
    }

    if ($("mealDate")) $("mealDate").value = today();
    if ($("filterDate")) $("filterDate").value = today();

    if ($("foodLogDate")) $("foodLogDate").value = today();
    if ($("foodLogTime")) $("foodLogTime").value = currentTime();

    if ($("fluidDate")) $("fluidDate").value = today();
    if ($("fluidTime")) $("fluidTime").value = currentTime();

    if ($("weekStart")) {
        const date = new Date();

        const day = date.getDay();
        const difference = day === 0 ? -6 : 1 - day;

        date.setDate(date.getDate() + difference);

        $("weekStart").value = date.toISOString().slice(0, 10);
    }

    if ($("weekEnd")) {
        const date = new Date();

        const day = date.getDay();
        const difference = day === 0 ? 0 : 7 - day;

        date.setDate(date.getDate() + difference);

        $("weekEnd").value = date.toISOString().slice(0, 10);
    }

    if ($("nutritionStart")) {
        $("nutritionStart").value = today();
    }

    if ($("nutritionEnd")) {
        $("nutritionEnd").value = today();
    }

    if ($("reportStart")) {
        $("reportStart").value = today();
    }

    if ($("reportEnd")) {
        $("reportEnd").value = today();
    }

    if ($("weeklyBudget")) {
        $("weeklyBudget").value = getBudget();
    }
}

/* ============================================================
   4. MEAL FORM
============================================================ */

function getNutritionFromForm() {
    return {
        calories: numberValue($("calories")?.value),
        protein: numberValue($("protein")?.value),
        carbs: numberValue($("carbs")?.value),
        fat: numberValue($("fat")?.value),
        sodium: numberValue($("sodium")?.value),
        potassium: numberValue($("potassium")?.value),
        phosphorus: numberValue($("phosphorus")?.value),
        fiber: numberValue($("fiber")?.value)
    };
}

function clearMealForm() {
    const form = $("mealForm");

    if (form) form.reset();

    if ($("mealId")) $("mealId").value = "";
    if ($("mealRecipeId")) $("mealRecipeId").value = "";

    if ($("mealDate")) $("mealDate").value = today();

    if ($("formHeading")) {
        $("formHeading").textContent = "Add a Meal";
    }

    if ($("cancelEdit")) {
        $("cancelEdit").style.display = "none";
    }
}

function fillMealForm(meal) {
    if (!meal) return;

    $("mealId").value = meal.id ?? "";
    $("mealRecipeId").value = meal.recipeId ?? "";

    $("mealName").value = meal.name ?? "";
    $("mealCategory").value = meal.meal ?? meal.category ?? "";

    $("mealDate").value = meal.date ?? today();
    $("mealTime").value = meal.time ?? "";

    $("servingSize").value = meal.servingSize ?? "";
    $("mealCost").value = meal.cost ?? "";

    $("mealIngredients").value = meal.ingredients ?? "";
    $("actualIngredients").value = meal.actualIngredients ?? "";
    $("additionalIngredients").value = meal.additionalIngredients ?? "";

    $("cookingNotes").value = meal.cookingNotes ?? "";

    const nutrition = meal.nutrition ?? {};

    $("calories").value = nutrition.calories ?? "";
    $("protein").value = nutrition.protein ?? "";
    $("carbs").value = nutrition.carbs ?? "";
    $("fat").value = nutrition.fat ?? "";
    $("sodium").value = nutrition.sodium ?? "";
    $("potassium").value = nutrition.potassium ?? "";
    $("phosphorus").value = nutrition.phosphorus ?? "";
    $("fiber").value = nutrition.fiber ?? "";

    $("mealFavorite").checked = Boolean(meal.favorite);

    $("formHeading").textContent = "Edit Meal";

    $("cancelEdit").style.display = "inline-block";

    $("plannerSection").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

function handleMealSubmit(event) {
    event.preventDefault();

    const meals = getMeals();

    const id = $("mealId").value || generateId();

    const existing = meals.find((meal) => meal.id === id);

    const meal = {
        id,
        recipeId: $("mealRecipeId").value || null,

        name: $("mealName").value.trim(),

        meal: $("mealCategory").value,
        category: $("mealCategory").value,

        date: $("mealDate").value,
        time: $("mealTime").value,

        servingSize: $("servingSize").value.trim(),

        cost: numberValue($("mealCost").value),

        ingredients: $("mealIngredients").value.trim(),

        actualIngredients: $("actualIngredients").value.trim(),

        additionalIngredients: $("additionalIngredients").value.trim(),

        cookingNotes: $("cookingNotes").value.trim(),

        nutrition: getNutritionFromForm(),

        favorite: $("mealFavorite").checked,

        status: existing?.status ?? "Planned",

        inventoryDeducted: existing?.inventoryDeducted ?? false,

        createdAt: existing?.createdAt ?? new Date().toISOString(),

        updatedAt: new Date().toISOString()
    };

    if (!meal.name || !meal.date || !meal.meal) {
        alert("Please complete the required meal information.");
        return;
    }

    const index = meals.findIndex((item) => item.id === id);

    if (index >= 0) {
        meals[index] = meal;
    } else {
        meals.push(meal);
    }

    if (saveStorage(STORAGE_KEYS.meals, meals)) {
        clearMealForm();
        renderAll();
    }
}

/* ============================================================
   5. MEAL EDIT / DELETE / COMPLETE
============================================================ */

function editMeal(id) {
    const meal = getMeals().find((item) => item.id === id);

    if (meal) fillMealForm(meal);
}

function deleteMeal(id) {
    if (!confirm("Delete this meal?")) return;

    const meals = getMeals().filter((meal) => meal.id !== id);

    saveStorage(STORAGE_KEYS.meals, meals);

    renderAll();
}

function toggleFavorite(id) {
    const meals = getMeals();

    const meal = meals.find((item) => item.id === id);

    if (!meal) return;

    meal.favorite = !meal.favorite;

    saveStorage(STORAGE_KEYS.meals, meals);

    renderAll();
}

function completeMeal(id) {
    const meals = getMeals();

    const meal = meals.find((item) => item.id === id);

    if (!meal) return;

    if (meal.status === "Completed") {
        alert("This meal is already marked as completed.");
        return;
    }

    meal.status = "Completed";
    meal.completedAt = new Date().toISOString();

    if (meal.date && meal.date < today()) {
        deductInventoryForMeal(meal);
    }

    saveStorage(STORAGE_KEYS.meals, meals);

    renderAll();
}

/* ============================================================
   6. INVENTORY DEDUCTION
============================================================ */

function parseIngredients(text) {
    if (!text) return [];

    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const parts = line.split("|").map((part) => part.trim());

            if (parts.length < 3) return null;

            const name = parts[0];
            const quantity = numberValue(parts[1]);
            const unit = parts[2];

            if (!name || quantity <= 0 || !unit) return null;

            return {
                name,
                quantity,
                unit
            };
        })
        .filter(Boolean);
}

function deductInventoryForMeal(meal) {
    if (meal.inventoryDeducted) return;

    const ingredients = parseIngredients(meal.actualIngredients);

    if (!ingredients.length) return;

    const inventory = getInventory();

    ingredients.forEach((ingredient) => {
        const item = inventory.find((entry) => {
            const sameName =
                String(entry.name ?? entry.item ?? "")
                    .toLowerCase() === ingredient.name.toLowerCase();

            const sameUnit =
                String(entry.unit ?? "").toLowerCase() ===
                ingredient.unit.toLowerCase();

            return sameName && sameUnit;
        });

        if (item) {
            item.quantity = Math.max(
                0,
                numberValue(item.quantity) - ingredient.quantity
            );

            item.updatedAt = new Date().toISOString();
        } else {
            addGroceryItem({
                name: ingredient.name,
                quantity: `${ingredient.quantity} ${ingredient.unit}`,
                notes: "Added automatically because inventory was insufficient."
            });
        }
    });

    saveStorage(STORAGE_KEYS.inventory, inventory);

    meal.inventoryDeducted = true;
}

/* ============================================================
   7. MEAL DISPLAY
============================================================ */

function mealCard(meal) {
    const nutrition = meal.nutrition ?? {};

    const status = meal.status ?? "Planned";

    const statusClass =
        status === "Completed"
            ? "bg-success"
            : "bg-secondary";

    return `
        <div class="meal-card">
            <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">

                <div>
                    <h5>${escapeHTML(meal.name)}</h5>

                    <div class="small-muted">
                        ${escapeHTML(meal.meal ?? meal.category ?? "Meal")}
                        · ${formatDate(meal.date)}
                        ${meal.time ? " · " + escapeHTML(meal.time) : ""}
                    </div>
                </div>

                <span class="badge ${statusClass} status-badge">
                    ${escapeHTML(status)}
                </span>

            </div>

            <hr>

            <p>
                <strong>Serving:</strong>
                ${escapeHTML(meal.servingSize || "Not specified")}
            </p>

            <p>
                <strong>Estimated Cost:</strong>
                ${formatCurrency(meal.cost)}
            </p>

            ${
                meal.ingredients
                    ? `<p><strong>Original Ingredients:</strong><br>
                        <span class="meal-content">${escapeHTML(meal.ingredients)}</span></p>`
                    : ""
            }

            ${
                meal.actualIngredients
                    ? `<p><strong>Actual Ingredients Used:</strong><br>
                        <span class="meal-content">${escapeHTML(meal.actualIngredients)}</span></p>`
                    : ""
            }

            ${
                meal.additionalIngredients
                    ? `<p><strong>Additional Ingredients:</strong><br>
                        <span class="meal-content">${escapeHTML(meal.additionalIngredients)}</span></p>`
                    : ""
            }

            ${
                meal.cookingNotes
                    ? `<p><strong>Cooking Notes:</strong><br>
                        <span class="meal-content">${escapeHTML(meal.cookingNotes)}</span></p>`
                    : ""
            }

            <div class="row g-2 small mb-3">
                <div class="col-6 col-md-3">Calories: ${numberValue(nutrition.calories)} kcal</div>
                <div class="col-6 col-md-3">Protein: ${numberValue(nutrition.protein)} g</div>
                <div class="col-6 col-md-3">Carbs: ${numberValue(nutrition.carbs)} g</div>
                <div class="col-6 col-md-3">Fat: ${numberValue(nutrition.fat)} g</div>
                <div class="col-6 col-md-3">Sodium: ${numberValue(nutrition.sodium)} mg</div>
                <div class="col-6 col-md-3">Potassium: ${numberValue(nutrition.potassium)} mg</div>
                <div class="col-6 col-md-3">Phosphorus: ${numberValue(nutrition.phosphorus)} mg</div>
                <div class="col-6 col-md-3">Fiber: ${numberValue(nutrition.fiber)} g</div>
            </div>

            <div class="d-flex flex-wrap gap-2 no-print">

                <button class="btn btn-sm btn-outline-primary"
                    data-action="edit-meal"
                    data-id="${escapeHTML(meal.id)}">
                    Edit
                </button>

                <button class="btn btn-sm btn-outline-danger"
                    data-action="delete-meal"
                    data-id="${escapeHTML(meal.id)}">
                    Delete
                </button>

                <button class="btn btn-sm btn-outline-warning"
                    data-action="favorite-meal"
                    data-id="${escapeHTML(meal.id)}">
                    ${meal.favorite ? "★ Remove Favorite" : "☆ Favorite"}
                </button>

                ${
                    status !== "Completed"
                        ? `<button class="btn btn-sm btn-success"
                            data-action="complete-meal"
                            data-id="${escapeHTML(meal.id)}">
                            Mark Completed
                        </button>`
                        : ""
                }

                <button class="btn btn-sm btn-outline-success"
                    data-action="template-meal"
                    data-id="${escapeHTML(meal.id)}">
                    Save Template
                </button>

            </div>
        </div>
    `;
}

function renderMeals() {
    const meals = getMeals();

    const plannedContainer = $("plannedMealResults");
    const allContainer = $("mealResults");

    if (!plannedContainer || !allContainer) return;

    const filterDate = $("filterDate")?.value ?? "";
    const search = ($("searchMeal")?.value ?? "").toLowerCase();
    const category = $("filterCategory")?.value ?? "";

    let filtered = [...meals];

    if (filterDate) {
        filtered = filtered.filter((meal) => meal.date === filterDate);
    }

    if (search) {
        filtered = filtered.filter((meal) =>
            String(meal.name ?? "").toLowerCase().includes(search)
        );
    }

    if (category) {
        filtered = filtered.filter(
            (meal) => (meal.meal ?? meal.category) === category
        );
    }

    const planned = filtered.filter(
        (meal) => meal.status !== "Completed"
    );

    if (planned.length) {
        plannedContainer.innerHTML = planned
            .sort((a, b) =>
                `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)
            )
            .map(mealCard)
            .join("");
    } else {
        showEmpty(plannedContainer, "No planned meals found.");
    }

    if (filtered.length) {
        allContainer.innerHTML = filtered
            .sort((a, b) =>
                `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)
            )
            .map(mealCard)
            .join("");
    } else {
        showEmpty(allContainer, "No meal entries found.");
    }

    renderPlannerPrint(filtered);
}

function renderPlannerPrint(meals) {
    const container = $("plannerPrint");

    if (!container) return;

    container.innerHTML = `
        <h2>Life With Hope - Meal Plan</h2>
        <p class="print-subtitle">Generated on ${formatDate(today())}</p>

        ${meals.map((meal) => `
            <div class="print-item mb-3">
                <h3>${escapeHTML(meal.name)}</h3>
                <p>
                    ${escapeHTML(meal.meal ?? meal.category ?? "")}
                    | ${formatDate(meal.date)}
                    | ${escapeHTML(meal.time ?? "")}
                </p>
                <p><strong>Serving:</strong> ${escapeHTML(meal.servingSize ?? "")}</p>
                <p><strong>Ingredients:</strong><br>${escapeHTML(meal.actualIngredients ?? meal.ingredients ?? "")}</p>
                <p><strong>Notes:</strong> ${escapeHTML(meal.cookingNotes ?? "")}</p>
                <p><strong>Status:</strong> ${escapeHTML(meal.status ?? "Planned")}</p>
            </div>
        `).join("")}
    `;
}

/* ============================================================
   8. SHOW ALL MEALS / FAVORITES
============================================================ */

function showAllMeals() {
    if ($("filterDate")) $("filterDate").value = "";
    if ($("searchMeal")) $("searchMeal").value = "";
    if ($("filterCategory")) $("filterCategory").value = "";

    renderMeals();
}

function showFavorites() {
    const favorites = getMeals().filter((meal) => meal.favorite);

    if ($("plannedMealResults")) {
        $("plannedMealResults").innerHTML = favorites.length
            ? favorites.map(mealCard).join("")
            : `<div class="empty-message">No favorite meals yet.</div>`;
    }

    if ($("mealResults")) {
        showEmpty($("mealResults"), "Showing favorite meals above.");
    }
}

/* ============================================================
   9. WEEKLY CALENDAR
============================================================ */

function renderWeeklyCalendar() {
    const container = $("weeklyCalendar");

    if (!container) return;

    const start = $("weekStart")?.value;
    const end = $("weekEnd")?.value;

    if (!start || !end || start > end) {
        showEmpty(container, "Please select a valid date range.");
        return;
    }

    const meals = getMeals().filter(
        (meal) => meal.date >= start && meal.date <= end
    );

    const days = [];

    const current = new Date(`${start}T00:00:00`);
    const last = new Date(`${end}T00:00:00`);

    while (current <= last) {
        const date = current.toISOString().slice(0, 10);

        const dayMeals = meals.filter((meal) => meal.date === date);

        days.push({
            date,
            meals: dayMeals
        });

        current.setDate(current.getDate() + 1);
    }

    container.innerHTML = days.map((day) => `
        <div class="col-md-4 col-lg-3">
            <div class="week-day">
                <strong>${formatDate(day.date)}</strong>

                ${
                    day.meals.length
                        ? day.meals
                            .sort((a, b) => String(a.time).localeCompare(String(b.time)))
                            .map((meal) => `
                                <div class="week-meal">
                                    <strong>${escapeHTML(meal.meal ?? meal.category ?? "")}</strong><br>
                                    ${escapeHTML(meal.time ?? "")}
                                    ${escapeHTML(meal.name)}
                                </div>
                            `)
                            .join("")
                        : `<p class="small-muted mt-2">No meals planned.</p>`
                }
            </div>
        </div>
    `).join("");

    renderWeeklyPrint(days);
}

function renderWeeklyPrint(days) {
    const container = $("weeklyPrint");

    if (!container) return;

    container.innerHTML = `
        <h2>Weekly Meal Calendar</h2>

        <p class="weekly-print-period">
            ${formatDate($("weekStart")?.value)}
            to
            ${formatDate($("weekEnd")?.value)}
        </p>

        ${days.map((day) => `
            <div class="weekly-print-day">
                <strong>${formatDate(day.date)}</strong>

                ${
                    day.meals.length
                        ? day.meals.map((meal) => `
                            <div>
                                ${escapeHTML(meal.time ?? "")}
                                - ${escapeHTML(meal.meal ?? meal.category ?? "")}
                                - ${escapeHTML(meal.name)}
                            </div>
                        `).join("")
                        : `<div>No meals planned.</div>`
                }
            </div>
        `).join("")}
    `;
}

/* ============================================================
   10. NUTRITION SUMMARY
============================================================ */

function renderNutrition() {
    const container = $("nutritionResults");

    if (!container) return;

    const start = $("nutritionStart")?.value ?? "";
    const end = $("nutritionEnd")?.value ?? "";

    const meals = getMeals().filter((meal) => {
        if (start && meal.date < start) return false;
        if (end && meal.date > end) return false;

        return true;
    });

    const nutrients = [
        ["Calories", "calories", "kcal"],
        ["Protein", "protein", "g"],
        ["Carbohydrates", "carbs", "g"],
        ["Fat", "fat", "g"],
        ["Sodium", "sodium", "mg"],
        ["Potassium", "potassium", "mg"],
        ["Phosphorus", "phosphorus", "mg"],
        ["Fiber", "fiber", "g"]
    ];

    const totals = {};

    nutrients.forEach(([label, key]) => {
        totals[key] = meals.reduce(
            (sum, meal) =>
                sum + numberValue(meal.nutrition?.[key]),
            0
        );
    });

    container.innerHTML = nutrients.map(([label, key, unit]) => `
        <tr>
            <td>${label}</td>
            <td>${Number(totals[key].toFixed(2))} ${unit}</td>
        </tr>
    `).join("");

    if ($("nutritionPrint")) {
        $("nutritionPrint").innerHTML = `
            <h2>Nutritional Summary</h2>
            <p class="print-subtitle">
                ${formatDate(start)} to ${formatDate(end)}
            </p>
            <table>
                <thead>
                    <tr><th>Nutrient</th><th>Total</th></tr>
                </thead>
                <tbody>
                    ${nutrients.map(([label, key, unit]) => `
                        <tr>
                            <td>${label}</td>
                            <td>${Number(totals[key].toFixed(2))} ${unit}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        `;
    }
}

/* ============================================================
   11. INVENTORY
============================================================ */

function addInventory(event) {
    event.preventDefault();

    const name = $("inventoryName").value.trim();
    const quantity = numberValue($("inventoryQuantity").value);
    const unit = $("inventoryUnit").value.trim();

    if (!name || quantity < 0 || !unit) return;

    const inventory = getInventory();

    const existing = inventory.find((item) =>
        String(item.name ?? item.item ?? "").toLowerCase() ===
            name.toLowerCase() &&
        String(item.unit ?? "").toLowerCase() === unit.toLowerCase()
    );

    if (existing) {
        existing.quantity = quantity;
        existing.updatedAt = new Date().toISOString();
    } else {
        inventory.push({
            id: generateId(),
            name,
            quantity,
            unit,
            createdAt: new Date().toISOString()
        });
    }

    if (saveStorage(STORAGE_KEYS.inventory, inventory)) {
        $("inventoryForm").reset();
        renderInventory();
    }
}

function deleteInventory(id) {
    if (!confirm("Remove this inventory item?")) return;

    const inventory = getInventory().filter(
        (item) => item.id !== id
    );

    saveStorage(STORAGE_KEYS.inventory, inventory);

    renderInventory();
}

function renderInventory() {
    const container = $("inventoryResults");

    if (!container) return;

    const inventory = getInventory();

    if (!inventory.length) {
        showEmpty(container, "No inventory items yet.");
        return;
    }

    container.innerHTML = inventory.map((item) => `
        <div class="inventory-row">
            <div class="inventory-name">
                <strong>${escapeHTML(item.name ?? item.item ?? "")}</strong>
            </div>

            <div>
                ${numberValue(item.quantity)}
                ${escapeHTML(item.unit ?? "")}
            </div>

            <div class="small-muted">
                Inventory
            </div>

            <button class="btn btn-sm btn-outline-danger no-print"
                data-action="delete-inventory"
                data-id="${escapeHTML(item.id)}">
                Delete
            </button>
        </div>
    `).join("");
}

/* ============================================================
   12. GROCERY LIST
============================================================ */

function addGroceryItem(item) {
    const groceries = getGroceries();

    groceries.push({
        id: generateId(),
        name: item.name,
        quantity: item.quantity ?? "",
        cost: numberValue(item.cost),
        status: "Pending",
        notes: item.notes ?? "",
        createdAt: new Date().toISOString()
    });

    saveStorage(STORAGE_KEYS.groceries, groceries);
}

function addGrocery(event) {
    event.preventDefault();

    const name = $("groceryName").value.trim();

    if (!name) return;

    addGroceryItem({
        name,
        quantity: $("groceryQuantity").value.trim(),
        cost: $("groceryCost").value
    });

    $("groceryForm").reset();

    renderGroceries();
    renderStats();
}

function toggleGrocery(id) {
    const groceries = getGroceries();

    const item = groceries.find((grocery) => grocery.id === id);

    if (!item) return;

    item.status =
        item.status === "Purchased"
            ? "Pending"
            : "Purchased";

    item.completed = item.status === "Purchased";

    saveStorage(STORAGE_KEYS.groceries, groceries);

    renderGroceries();
}

function deleteGrocery(id) {
    if (!confirm("Delete this grocery item?")) return;

    const groceries = getGroceries().filter(
        (item) => item.id !== id
    );

    saveStorage(STORAGE_KEYS.groceries, groceries);

    renderGroceries();
    renderStats();
}

function clearPurchased() {
    if (!confirm("Remove all purchased items?")) return;

    const groceries = getGroceries().filter(
        (item) => item.status !== "Purchased" && !item.completed
    );

    saveStorage(STORAGE_KEYS.groceries, groceries);

    renderGroceries();
    renderStats();
}

function addIngredientsToGroceries() {
    const meals = getMeals();

    const ingredients = [];

    meals.forEach((meal) => {
        parseIngredients(meal.actualIngredients || meal.ingredients)
            .forEach((ingredient) => {
                ingredients.push(ingredient);
            });
    });

    if (!ingredients.length) {
        alert(
            "No ingredients found. Enter ingredients using this format:\n\nIngredient | Quantity | Unit"
        );

        return;
    }

    const groceries = getGroceries();

    ingredients.forEach((ingredient) => {
        const exists = groceries.some(
            (item) =>
                String(item.name ?? "").toLowerCase() ===
                ingredient.name.toLowerCase() &&
                item.status !== "Purchased"
        );

        if (!exists) {
            groceries.push({
                id: generateId(),
                name: ingredient.name,
                quantity: `${ingredient.quantity} ${ingredient.unit}`,
                cost: 0,
                status: "Pending",
                notes: "Added from meal ingredients."
            });
        }
    });

    saveStorage(STORAGE_KEYS.groceries, groceries);

    renderGroceries();

    alert("Ingredients have been added to your grocery list.");
}

function renderGroceries() {
    const container = $("groceryResults");

    if (!container) return;

    const groceries = getGroceries();

    if (!groceries.length) {
        showEmpty(container, "Your grocery list is empty.");
        return;
    }

    container.innerHTML = groceries.map((item) => `
        <div class="d-flex justify-content-between align-items-center border-bottom py-2 gap-2">

            <div>
                <strong class="${item.status === "Purchased" ? "text-decoration-line-through text-muted" : ""}">
                    ${escapeHTML(item.name ?? item.item ?? "")}
                </strong>

                <div class="small-muted">
                    ${escapeHTML(item.quantity ?? "")}
                    ${item.cost ? " · " + formatCurrency(item.cost) : ""}
                    · ${escapeHTML(item.status ?? "Pending")}
                </div>
            </div>

            <div class="d-flex gap-1 no-print">

                <button class="btn btn-sm btn-outline-success"
                    data-action="toggle-grocery"
                    data-id="${escapeHTML(item.id)}">
                    ${item.status === "Purchased" ? "Undo" : "Purchased"}
                </button>

                <button class="btn btn-sm btn-outline-danger"
                    data-action="delete-grocery"
                    data-id="${escapeHTML(item.id)}">
                    Delete
                </button>

            </div>

        </div>
    `).join("");
}

/* ============================================================
   13. FOOD INTAKE LOG
============================================================ */

function addFoodLog(event) {
    event.preventDefault();

    const food = {
        id: generateId(),
        name: $("foodLogName").value.trim(),
        category: $("foodLogCategory").value,
        date: $("foodLogDate").value,
        time: $("foodLogTime").value,
        createdAt: new Date().toISOString()
    };

    if (!food.name || !food.date || !food.time) return;

    const logs = getFoodLogs();

    logs.push(food);

    if (saveStorage(STORAGE_KEYS.food, logs)) {
        $("foodLogName").value = "";

        renderFoodLogs();
        renderStats();
    }
}

function deleteFoodLog(id) {
    if (!confirm("Delete this food entry?")) return;

    const logs = getFoodLogs().filter(
        (item) => item.id !== id
    );

    saveStorage(STORAGE_KEYS.food, logs);

    renderFoodLogs();
    renderStats();
}

function renderFoodLogs() {
    const container = $("foodLogResults");

    if (!container) return;

    const logs = getFoodLogs().sort((a, b) =>
        `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)
    );

    if (!logs.length) {
        showEmpty(container, "No food intake entries yet.");
        return;
    }

    container.innerHTML = logs.map((item) => `
        <div class="border-bottom py-2 d-flex justify-content-between gap-2">

            <div>
                <strong>${escapeHTML(item.name)}</strong>

                <div class="small-muted">
                    ${escapeHTML(item.category)}
                    · ${formatDate(item.date)}
                    · ${escapeHTML(item.time)}
                </div>
            </div>

            <button class="btn btn-sm btn-outline-danger no-print"
                data-action="delete-food"
                data-id="${escapeHTML(item.id)}">
                Delete
            </button>

        </div>
    `).join("");
}

/* ============================================================
   14. FLUID INTAKE LOG
============================================================ */

function addFluidLog(event) {
    event.preventDefault();

    const fluid = {
        id: generateId(),
        amount: numberValue($("fluidAmount").value),
        type: "Water / Fluid",
        date: $("fluidDate").value,
        time: $("fluidTime").value,
        createdAt: new Date().toISOString()
    };

    if (fluid.amount <= 0 || !fluid.date || !fluid.time) return;

    const logs = getFluidLogs();

    logs.push(fluid);

    if (saveStorage(STORAGE_KEYS.fluids, logs)) {
        $("fluidAmount").value = "";

        renderFluidLogs();
    }
}

function deleteFluidLog(id) {
    if (!confirm("Delete this fluid entry?")) return;

    const logs = getFluidLogs().filter(
        (item) => item.id !== id
    );

    saveStorage(STORAGE_KEYS.fluids, logs);

    renderFluidLogs();
}

function renderFluidLogs() {
    const container = $("fluidResults");

    if (!container) return;

    const logs = getFluidLogs().sort((a, b) =>
        `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)
    );

    if (!logs.length) {
        showEmpty(container, "No fluid intake entries yet.");
        return;
    }

    const total = logs.reduce(
        (sum, item) => sum + numberValue(item.amount),
        0
    );

    container.innerHTML = `
        <div class="alert alert-success">
            <strong>Total recorded fluid:</strong>
            ${total.toLocaleString()} mL
            <div class="small-muted">
                Total of all recorded entries, not a recommended daily target.
            </div>
        </div>

        ${logs.map((item) => `
            <div class="border-bottom py-2 d-flex justify-content-between gap-2">

                <div>
                    <strong>${numberValue(item.amount)} mL</strong>

                    <div class="small-muted">
                        ${formatDate(item.date)}
                        · ${escapeHTML(item.time)}
                    </div>
                </div>

                <button class="btn btn-sm btn-outline-danger no-print"
                    data-action="delete-fluid"
                    data-id="${escapeHTML(item.id)}">
                    Delete
                </button>

            </div>
        `).join("")}
    `;
}

/* ============================================================
   15. DOCTOR'S REPORT
============================================================ */

function generateDoctorReport() {
    const start = $("reportStart")?.value ?? "";
    const end = $("reportEnd")?.value ?? "";

    if (!start || !end || start > end) {
        alert("Please select a valid report date range.");
        return;
    }

    const meals = getMeals().filter(
        (meal) => meal.date >= start && meal.date <= end
    );

    const food = getFoodLogs().filter(
        (item) => item.date >= start && item.date <= end
    );

    const fluids = getFluidLogs().filter(
        (item) => item.date >= start && item.date <= end
    );

    const totalFluid = fluids.reduce(
        (sum, item) => sum + numberValue(item.amount),
        0
    );

    const patient = $("patientName")?.value.trim() || "Not provided";
    const age = $("patientAge")?.value || "Not provided";
    const doctor = $("doctorName")?.value.trim() || "Not provided";

    const html = `
        <h2>Life With Hope - Meal Planner Report</h2>

        <p class="print-patient">
            <strong>Patient:</strong> ${escapeHTML(patient)}
            |
            <strong>Age:</strong> ${escapeHTML(age)}
        </p>

        <p class="print-patient">
            <strong>Healthcare Provider:</strong> ${escapeHTML(doctor)}
        </p>

        <p class="print-patient">
            <strong>Period:</strong>
            ${formatDate(start)} to ${formatDate(end)}
        </p>

        <hr>

        <h3>Planned Meals</h3>

        ${
            meals.length
                ? meals.map((meal) => `
                    <div class="print-item">
                        <strong>${escapeHTML(meal.name)}</strong>
                        <p>
                            ${escapeHTML(meal.meal ?? meal.category ?? "")}
                            · ${formatDate(meal.date)}
                            · ${escapeHTML(meal.time ?? "")}
                        </p>
                        <p>Serving: ${escapeHTML(meal.servingSize ?? "")}</p>
                        <p>Status: ${escapeHTML(meal.status ?? "Planned")}</p>
                        <p>Ingredients: ${escapeHTML(meal.actualIngredients ?? meal.ingredients ?? "")}</p>
                    </div>
                `).join("")
                : "<p>No planned meals for this period.</p>"
        }

        <hr>

        <h3>Actual Food Intake</h3>

        ${
            food.length
                ? food.map((item) => `
                    <p>
                        ${formatDate(item.date)}
                        · ${escapeHTML(item.time)}
                        · ${escapeHTML(item.category)}
                        · ${escapeHTML(item.name)}
                    </p>
                `).join("")
                : "<p>No food intake records.</p>"
        }

        <hr>

        <h3>Fluid Intake</h3>

        <p><strong>Total recorded fluid:</strong> ${totalFluid.toLocaleString()} mL</p>

        ${
            fluids.length
                ? fluids.map((item) => `
                    <p>
                        ${formatDate(item.date)}
                        · ${escapeHTML(item.time)}
                        · ${numberValue(item.amount)} mL
                    </p>
                `).join("")
                : "<p>No fluid intake records.</p>"
        }

        <hr>

        <p class="small-muted">
            This report summarizes manually entered information.
            It is not a medical diagnosis or individualized diet prescription.
            Please review the information with your healthcare provider.
        </p>
    `;

    if ($("doctorReport")) {
        $("doctorReport").innerHTML = html;
    }

    if ($("reportPrint")) {
        $("reportPrint").innerHTML = html;
    }
}

/* ============================================================
   16. FAVORITE MEALS
============================================================ */

function renderFavorites() {
    const container = $("favoriteResults");

    if (!container) return;

    const favorites = getMeals().filter(
        (meal) => meal.favorite
    );

    if (!favorites.length) {
        showEmpty(container, "No favorite meals saved yet.");
        return;
    }

    container.innerHTML = favorites.map((meal) => `
        <div class="border-bottom py-3">
            <strong>${escapeHTML(meal.name)}</strong>

            <div class="small-muted">
                ${escapeHTML(meal.meal ?? meal.category ?? "")}
                · ${formatDate(meal.date)}
            </div>

            <button class="btn btn-sm btn-outline-success mt-2 no-print"
                data-action="use-favorite"
                data-id="${escapeHTML(meal.id)}">
                Use This Meal
            </button>

            <button class="btn btn-sm btn-outline-warning mt-2 no-print"
                data-action="favorite-meal"
                data-id="${escapeHTML(meal.id)}">
                Remove Favorite
            </button>
        </div>
    `).join("");
}

function useFavorite(id) {
    const meal = getMeals().find((item) => item.id === id);

    if (!meal) return;

    fillMealForm({
        ...meal,
        id: "",
        date: today(),
        status: "Planned",
        inventoryDeducted: false
    });

    $("mealId").value = "";
}

/* ============================================================
   17. MEAL TEMPLATES
============================================================ */

function saveMealAsTemplate(id) {
    const meal = getMeals().find((item) => item.id === id);

    if (!meal) return;

    const templates = getTemplates();

    templates.push({
        id: generateId(),
        name: meal.name,
        title: meal.name,
        category: meal.meal ?? meal.category,
        meal: meal.meal ?? meal.category,
        servingSize: meal.servingSize,
        ingredients: meal.ingredients,
        actualIngredients: meal.actualIngredients,
        additionalIngredients: meal.additionalIngredients,
        cookingNotes: meal.cookingNotes,
        nutrition: meal.nutrition,
        createdAt: new Date().toISOString()
    });

    saveStorage(STORAGE_KEYS.templates, templates);

    renderTemplates();

    alert("Meal template saved.");
}

function saveCurrentMealAsTemplate() {
    const name = $("mealName")?.value.trim();

    if (!name) {
        alert("Enter a meal name first.");
        return;
    }

    const templates = getTemplates();

    templates.push({
        id: generateId(),
        name,
        title: name,
        category: $("mealCategory").value,
        meal: $("mealCategory").value,
        servingSize: $("servingSize").value,
        ingredients: $("mealIngredients").value,
        actualIngredients: $("actualIngredients").value,
        additionalIngredients: $("additionalIngredients").value,
        cookingNotes: $("cookingNotes").value,
        nutrition: getNutritionFromForm(),
        createdAt: new Date().toISOString()
    });

    saveStorage(STORAGE_KEYS.templates, templates);

    renderTemplates();

    alert("Template saved successfully.");
}

function useTemplate(id) {
    const template = getTemplates().find(
        (item) => item.id === id
    );

    if (!template) return;

    fillMealForm({
        ...template,
        id: "",
        date: today(),
        time: "",
        status: "Planned",
        favorite: false,
        inventoryDeducted: false
    });

    $("mealId").value = "";
}

function deleteTemplate(id) {
    if (!confirm("Delete this template?")) return;

    const templates = getTemplates().filter(
        (item) => item.id !== id
    );

    saveStorage(STORAGE_KEYS.templates, templates);

    renderTemplates();
}

function renderTemplates() {
    const container = $("templateResults");

    if (!container) return;

    const templates = getTemplates();

    if (!templates.length) {
        showEmpty(container, "No meal templates saved yet.");
        return;
    }

    container.innerHTML = templates.map((item) => `
        <div class="border-bottom py-3">
            <strong>${escapeHTML(item.name ?? item.title ?? "")}</strong>

            <div class="small-muted">
                ${escapeHTML(item.category ?? item.meal ?? "")}
                · ${escapeHTML(item.servingSize ?? "")}
            </div>

            <div class="d-flex gap-2 mt-2 no-print">

                <button class="btn btn-sm btn-success"
                    data-action="use-template"
                    data-id="${escapeHTML(item.id)}">
                    Use Template
                </button>

                <button class="btn btn-sm btn-outline-danger"
                    data-action="delete-template"
                    data-id="${escapeHTML(item.id)}">
                    Delete
                </button>

            </div>
        </div>
    `).join("");
}

/* ============================================================
   18. FOOD SUBSTITUTIONS
============================================================ */

function addSubstitution(event) {
    event.preventDefault();

    const original = $("subOriginal").value.trim();
    const alternative = $("subAlternative").value.trim();

    if (!original || !alternative) return;

    const substitutions = getSubstitutions();

    substitutions.push({
        id: generateId(),
        name: original,
        original,
        originalFood: original,
        alternative,
        substitute: alternative,
        replacement: alternative,
        date: today(),
        createdAt: new Date().toISOString()
    });

    if (saveStorage(STORAGE_KEYS.substitutions, substitutions)) {
        $("substitutionForm").reset();

        renderSubstitutions();
    }
}

function deleteSubstitution(id) {
    if (!confirm("Delete this substitution note?")) return;

    const substitutions = getSubstitutions().filter(
        (item) => item.id !== id
    );

    saveStorage(STORAGE_KEYS.substitutions, substitutions);

    renderSubstitutions();
}

function renderSubstitutions() {
    const container = $("substitutionResults");

    if (!container) return;

    const substitutions = getSubstitutions();

    if (!substitutions.length) {
        showEmpty(container, "No substitution notes saved.");
        return;
    }

    container.innerHTML = substitutions.map((item) => `
        <div class="border-bottom py-2 d-flex justify-content-between gap-2">

            <div>
                <strong>${escapeHTML(item.original ?? item.name ?? "")}</strong>
                <span class="text-success"> → </span>
                ${escapeHTML(item.alternative ?? item.substitute ?? "")}

                <div class="small-muted">
                    ${formatDate(item.date)}
                </div>
            </div>

            <button class="btn btn-sm btn-outline-danger no-print"
                data-action="delete-substitution"
                data-id="${escapeHTML(item.id)}">
                Delete
            </button>

        </div>
    `).join("");
}

/* ============================================================
   19. MEAL REMINDERS
============================================================ */

function addReminder(event) {
    event.preventDefault();

    const name = $("reminderName").value.trim();
    const time = $("reminderTime").value;
    const category = $("reminderCategory").value;

    if (!name || !time) return;

    const reminders = getReminders();

    reminders.push({
        id: generateId(),
        name,
        title: name,
        message: name,
        time,
        category,
        date: today(),
        status: "Active",
        createdAt: new Date().toISOString()
    });

    if (saveStorage(STORAGE_KEYS.reminders, reminders)) {
        $("reminderForm").reset();

        renderReminders();
    }
}

function deleteReminder(id) {
    if (!confirm("Delete this reminder?")) return;

    const reminders = getReminders().filter(
        (item) => item.id !== id
    );

    saveStorage(STORAGE_KEYS.reminders, reminders);

    renderReminders();
}

function renderReminders() {
    const container = $("reminderResults");

    if (!container) return;

    const reminders = getReminders().sort((a, b) =>
        String(a.time).localeCompare(String(b.time))
    );

    if (!reminders.length) {
        showEmpty(container, "No reminders saved.");
        return;
    }

    container.innerHTML = reminders.map((item) => `
        <div class="border-bottom py-2 d-flex justify-content-between gap-2">

            <div>
                <strong>${escapeHTML(item.name ?? item.title ?? "")}</strong>

                <div class="small-muted">
                    ${escapeHTML(item.category ?? "")}
                    · ${escapeHTML(item.time ?? "")}
                </div>
            </div>

            <button class="btn btn-sm btn-outline-danger no-print"
                data-action="delete-reminder"
                data-id="${escapeHTML(item.id)}">
                Delete
            </button>

        </div>
    `).join("");
}

function checkReminders() {
    const now = currentTime();
    const date = today();

    const reminders = getReminders();

    reminders.forEach((item) => {
        const reminderDate = item.date ?? date;

        if (
            reminderDate === date &&
            item.time === now &&
            item.lastNotified !== `${date}-${now}`
        ) {
            alert(
                `Meal Reminder\n\n${item.name ?? item.title}\n${item.category ?? ""}`
            );

            item.lastNotified = `${date}-${now}`;
        }
    });

    saveStorage(STORAGE_KEYS.reminders, reminders);
}

/* ============================================================
   20. BUDGET TRACKER
============================================================ */

function updateBudget() {
    const budget = numberValue($("weeklyBudget")?.value);

    saveStorage(STORAGE_KEYS.budget, budget);

    renderBudget();
    renderStats();
}

function renderBudget() {
    const budget = getBudget();

    const total = getMeals().reduce(
        (sum, meal) => sum + numberValue(meal.cost),
        0
    );

    if ($("weeklyBudget")) {
        $("weeklyBudget").value = budget;
    }

    if ($("totalMealCost")) {
        $("totalMealCost").value = formatCurrency(total);
    }

    if ($("budgetMessage")) {
        if (budget <= 0) {
            $("budgetMessage").textContent =
                "Enter your weekly budget to monitor estimated meal costs.";
        } else if (total > budget) {
            $("budgetMessage").textContent =
                `You are over your budget by ${formatCurrency(total - budget)}.`;
        } else {
            $("budgetMessage").textContent =
                `Remaining budget: ${formatCurrency(budget - total)}.`;
        }
    }
}

/* ============================================================
   21. MEAL HISTORY
============================================================ */

function renderHistory() {
    const container = $("historyResults");

    if (!container) return;

    const meals = getMeals().map((item) => ({
        ...item,
        historyType: "Meal"
    }));

    const food = getFoodLogs().map((item) => ({
        ...item,
        historyType: "Food Intake",
        name: item.name
    }));

    const history = [...meals, ...food].sort((a, b) =>
        `${b.date}${b.time ?? ""}`.localeCompare(
            `${a.date}${a.time ?? ""}`
        )
    );

    if (!history.length) {
        showEmpty(container, "No meal history available.");
        return;
    }

    container.innerHTML = history.map((item) => `
        <div class="border-bottom py-2">
            <strong>${escapeHTML(item.name)}</strong>

            <div class="small-muted">
                ${escapeHTML(item.historyType)}
                · ${formatDate(item.date)}
                ${item.time ? " · " + escapeHTML(item.time) : ""}
                ${item.status ? " · " + escapeHTML(item.status) : ""}
            </div>
        </div>
    `).join("");
}

/* ============================================================
   22. DASHBOARD STATISTICS
============================================================ */

function renderStats() {
    const meals = getMeals();
    const food = getFoodLogs();
    const groceries = getGroceries();

    if ($("statMeals")) {
        $("statMeals").textContent = meals.length;
    }

    if ($("statFood")) {
        $("statFood").textContent = food.length;
    }

    if ($("statGroceries")) {
        $("statGroceries").textContent = groceries.filter(
            (item) => item.status !== "Purchased" && !item.completed
        ).length;
    }

    if ($("statBudget")) {
        $("statBudget").textContent = formatCurrency(getBudget());
    }
}

/* ============================================================
   23. SECTION NAVIGATION
============================================================ */

function initializeSectionNavigation() {
    const buttons = document.querySelectorAll("[data-section]");

    buttons.forEach((button) => {
        button.addEventListener("click", () => {
            const targetId = button.dataset.section;

            document.querySelectorAll(".feature-section").forEach(
                (section) => {
                    section.classList.remove("active");
                }
            );

            const target = $(targetId);

            if (target) {
                target.classList.add("active");
            }

            buttons.forEach((item) => {
                item.classList.remove("btn-success");
                item.classList.add("btn-outline-success");
            });

            button.classList.remove("btn-outline-success");
            button.classList.add("btn-success");

            renderAll();
        });
    });
}

/* ============================================================
   24. PRINTING
============================================================ */

function printActiveSection(sectionId) {
    document.querySelectorAll(".feature-section").forEach(
        (section) => {
            section.classList.toggle(
                "active",
                section.id === sectionId
            );
        }
    );

    window.print();
}

function initializePrinting() {
    $("printMeals")?.addEventListener("click", () => {
        renderMeals();
        printActiveSection("plannerSection");
    });

    $("printWeekly")?.addEventListener("click", () => {
        renderWeeklyCalendar();
        printActiveSection("weeklySection");
    });

    $("printNutrition")?.addEventListener("click", () => {
        renderNutrition();
        printActiveSection("nutritionSection");
    });

    $("printReport")?.addEventListener("click", () => {
        generateDoctorReport();
        printActiveSection("reportSection");
    });

    window.addEventListener("afterprint", () => {
        renderAll();
    });
}

/* ============================================================
   25. BUTTON ACTION HANDLER
============================================================ */

document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");

    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id;

    switch (action) {
        case "edit-meal":
            editMeal(id);
            break;

        case "delete-meal":
            deleteMeal(id);
            break;

        case "favorite-meal":
            toggleFavorite(id);
            break;

        case "complete-meal":
            completeMeal(id);
            break;

        case "template-meal":
            saveMealAsTemplate(id);
            break;

        case "delete-inventory":
            deleteInventory(id);
            break;

        case "toggle-grocery":
            toggleGrocery(id);
            break;

        case "delete-grocery":
            deleteGrocery(id);
            break;

        case "delete-food":
            deleteFoodLog(id);
            break;

        case "delete-fluid":
            deleteFluidLog(id);
            break;

        case "use-favorite":
            useFavorite(id);
            break;

        case "use-template":
            useTemplate(id);
            break;

        case "delete-template":
            deleteTemplate(id);
            break;

        case "delete-substitution":
            deleteSubstitution(id);
            break;

        case "delete-reminder":
            deleteReminder(id);
            break;

        default:
            console.warn("Unknown Meal Planner action:", action);
    }
});

/* ============================================================
   26. EVENT LISTENERS
============================================================ */

function initializeEventListeners() {
    $("mealForm")?.addEventListener("submit", handleMealSubmit);

    $("cancelEdit")?.addEventListener("click", clearMealForm);

    $("saveTemplate")?.addEventListener(
        "click",
        saveCurrentMealAsTemplate
    );

    $("filterDate")?.addEventListener("change", renderMeals);
    $("searchMeal")?.addEventListener("input", renderMeals);
    $("filterCategory")?.addEventListener("change", renderMeals);

    $("showAllMeals")?.addEventListener("click", showAllMeals);
    $("showFavorites")?.addEventListener("click", showFavorites);

    $("addGroceriesFromMeals")?.addEventListener(
        "click",
        addIngredientsToGroceries
    );

    $("weekStart")?.addEventListener("change", renderWeeklyCalendar);
    $("weekEnd")?.addEventListener("change", renderWeeklyCalendar);

    $("nutritionStart")?.addEventListener("change", renderNutrition);
    $("nutritionEnd")?.addEventListener("change", renderNutrition);

    $("inventoryForm")?.addEventListener("submit", addInventory);
    $("groceryForm")?.addEventListener("submit", addGrocery);

    $("clearPurchased")?.addEventListener("click", clearPurchased);

    $("foodLogForm")?.addEventListener("submit", addFoodLog);
    $("fluidForm")?.addEventListener("submit", addFluidLog);

    $("generateReport")?.addEventListener(
        "click",
        generateDoctorReport
    );

    $("reportStart")?.addEventListener(
        "change",
        generateDoctorReport
    );

    $("reportEnd")?.addEventListener(
        "change",
        generateDoctorReport
    );

    $("substitutionForm")?.addEventListener(
        "submit",
        addSubstitution
    );

    $("reminderForm")?.addEventListener("submit", addReminder);

    $("weeklyBudget")?.addEventListener("change", updateBudget);
    $("weeklyBudget")?.addEventListener("input", renderBudget);

    initializePrinting();
    initializeSectionNavigation();
}

/* ============================================================
   27. RENDER EVERYTHING
============================================================ */

function renderAll() {
    renderMeals();
    renderWeeklyCalendar();
    renderNutrition();

    renderInventory();
    renderGroceries();

    renderFoodLogs();
    renderFluidLogs();

    renderFavorites();
    renderTemplates();

    renderSubstitutions();
    renderReminders();

    renderBudget();
    renderHistory();

    renderStats();
}

/* ============================================================
   28. INITIALIZE MEAL PLANNER
============================================================ */

function initializeMealPlanner() {
    initializeDefaults();

    initializeEventListeners();

    renderAll();

    // Check reminders while this page remains open.
    checkReminders();

    window.setInterval(checkReminders, 30000);

    console.log("Life With Hope Meal Planner initialized successfully.");
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeMealPlanner
    );
} else {
    initializeMealPlanner();
}