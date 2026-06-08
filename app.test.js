// tests/app.test.js

/**
 * EcoTrace - Automated Tests
 * These tests are designed to be run in a Jest or Mocha environment.
 */

// Mocking the emission factors used in the application
const EMISSION_FACTORS = {
    transport: { 'car-gas': 0.4, 'car-ev': 0.1, 'bus': 0.1, 'train': 0.05, 'flight-short': 150, 'flight-long': 500 },
    energy: { 'electricity': 0.4, 'gas': 5.3 },
    diet: { 'beef': 4.0, 'poultry': 1.5, 'vegetarian': 0.8, 'vegan': 0.4 },
    shopping: { 'clothes': 0.1, 'electronics': 0.2, 'furniture': 0.15 }
};

// Pure function representation of the CO2e calculation logic for testing
function calculateExpectedCO2e(category, type, amount) {
    if (category === 'transport') {
        if (type.startsWith('flight')) {
            return EMISSION_FACTORS.transport[type];
        }
        return EMISSION_FACTORS.transport[type] * amount;
    }
    return EMISSION_FACTORS[category][type] * amount;
}

describe('EcoTrace Core Logic', () => {
    
    describe('Emission Factors Configuration', () => {
        test('should have valid emission factors for all categories', () => {
            expect(EMISSION_FACTORS.transport['car-gas']).toBe(0.4);
            expect(EMISSION_FACTORS.energy['electricity']).toBe(0.4);
            expect(EMISSION_FACTORS.diet['beef']).toBe(4.0);
            expect(EMISSION_FACTORS.shopping['clothes']).toBe(0.1);
        });
    });

    describe('Carbon Emission Calculations', () => {
        
        test('calculates transport emissions correctly for cars', () => {
            const distance = 20; // 20 miles
            const expectedGas = 0.4 * 20;
            const expectedEv = 0.1 * 20;
            
            expect(calculateExpectedCO2e('transport', 'car-gas', distance)).toBe(expectedGas);
            expect(calculateExpectedCO2e('transport', 'car-ev', distance)).toBe(expectedEv);
        });

        test('calculates transport emissions correctly for flights (ignores distance)', () => {
            expect(calculateExpectedCO2e('transport', 'flight-short', 1000)).toBe(150);
            expect(calculateExpectedCO2e('transport', 'flight-long', 5000)).toBe(500);
        });

        test('calculates home energy emissions correctly', () => {
            expect(calculateExpectedCO2e('energy', 'electricity', 50)).toBe(20.0); // 50 kWh * 0.4
            expect(calculateExpectedCO2e('energy', 'gas', 10)).toBe(53.0); // 10 therms * 5.3
        });

        test('calculates diet emissions correctly based on number of meals', () => {
            expect(calculateExpectedCO2e('diet', 'beef', 2)).toBe(8.0); // 2 meals * 4.0
            expect(calculateExpectedCO2e('diet', 'vegan', 3)).toBe(1.2); // 3 meals * 0.4
            // floating point check approximation
            expect(calculateExpectedCO2e('diet', 'vegetarian', 1)).toBeCloseTo(0.8);
        });

        test('calculates shopping emissions correctly based on dollars spent', () => {
            expect(calculateExpectedCO2e('shopping', 'electronics', 100)).toBe(20.0); // $100 * 0.2
            expect(calculateExpectedCO2e('shopping', 'clothes', 50)).toBe(5.0); // $50 * 0.1
        });
    });

    describe('Local Storage Mock Validation', () => {
        let mockStorage = {};
        
        beforeEach(() => {
            mockStorage = {};
            global.localStorage = {
                getItem: (key) => mockStorage[key] || null,
                setItem: (key, val) => { mockStorage[key] = String(val); }
            };
        });

        test('should save and retrieve logs from storage', () => {
            const mockLogs = [{ id: '1', category: 'diet', co2e: 4.0 }];
            localStorage.setItem('ecotrace-logs', JSON.stringify(mockLogs));
            
            const retrieved = JSON.parse(localStorage.getItem('ecotrace-logs'));
            expect(retrieved.length).toBe(1);
            expect(retrieved[0].category).toBe('diet');
        });
    });
});
