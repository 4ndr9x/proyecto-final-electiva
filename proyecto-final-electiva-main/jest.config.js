module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: ['src/app.js', 'src/repositories/in-memory-tareas-repository.js'],
  coveragePathIgnorePatterns: ['/node_modules/'],
  coverageThreshold: {
    global: { lines: 85, branches: 75 }
  },
  coverageDirectory: 'coverage'
};
