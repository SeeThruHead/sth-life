Feature: Budgets
  A person can keep several budgets and switch between them from the sidebar. Each budget lives in its own
  store, so a new one starts empty, named "New budget", and the others stay as they were. The start page is
  only for a new account: adding a budget or deleting the last one never shows it. A fresh start copies the categories
  into a new budget without the money, and a budget can be renamed or deleted from Settings.

  Scenario: A new budget starts empty, and switching back shows the first as it was
    Given I have a budget
    When I add the account "Chequing" with a balance of "1250.00"
    And I add a new budget
    Then the open budget is "New budget"
    And Ready to Assign is "$0.00"
    And I never see the start page
    When I switch to the budget "Household"
    Then Ready to Assign is "$1,250.00"
    And the account "Chequing" shows "$1,250.00"
    When I reload the page
    Then the open budget is "Household"
    And Ready to Assign is "$1,250.00"

  Scenario: A fresh start keeps the categories and none of the money
    Given I have a budget
    When I add the account "Chequing" with a balance of "1250.00"
    And I go to "Settings"
    And I make a fresh start named "Household 2027"
    Then the open budget is "Household 2027"
    And Ready to Assign is "$0.00"

  Scenario: Renaming the budget, then deleting another one opens it again
    Given I have a budget
    When I go to "Settings"
    And I rename the budget to "Home"
    Then the open budget is "Home"
    When I add a new budget
    Then the open budget is "New budget"
    When I go to "Settings"
    And I delete the budget
    Then the open budget is "Home"
    When I go to "Settings"
    And I delete the budget
    Then the open budget is "New budget"
    And I never see the start page
