Feature: Auto-assigning
  The Assign menu fills every category the way YNAB does: up to its target, as last month was assigned or spent,
  or back to zero assigned or zero available. Each choice is one change on the person's store.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "3000.00"
    And I add the category group "Bills"
    And I add the category "Rent" to "Bills"
    And I add the category "Groceries" to "Bills"

  Scenario: Underfunded fills each target, and the resets take it back
    When I set a "Monthly" target of "1200.00" on "Rent"
    And I auto-assign "Underfunded"
    Then "Rent" in "Bills" has "$1,200.00" assigned, "$0.00" activity and "$1,200.00" available
    And Ready to Assign is "$1,800.00"
    And the server stores the phone's "v1.AssignmentsApplied"
    When I assign "100.00" to "Groceries"
    And I record "Corner Store" spending "40.00" in "Groceries" with the memo "" on "Chequing"
    And I auto-assign "Reset Available Amounts"
    Then "Groceries" in "Bills" has "$40.00" assigned, "-$40.00" activity and "$0.00" available
    And "Rent" in "Bills" has "$0.00" assigned, "$0.00" activity and "$0.00" available
    When I auto-assign "Reset Assigned Amounts"
    Then "Groceries" in "Bills" has "$0.00" assigned, "-$40.00" activity and "-$40.00" available
    When I reload the page
    Then "Groceries" in "Bills" has "$0.00" assigned, "-$40.00" activity and "-$40.00" available

  Scenario: Last month's assigned and spent amounts carry into the next month
    When I assign "300.00" to "Groceries"
    And I record "Corner Store" spending "120.00" in "Groceries" with the memo "" on "Chequing"
    And I go to the next month
    And I auto-assign "Assigned Last Month"
    Then "Groceries" in "Bills" has "$300.00" assigned, "$0.00" activity and "$480.00" available
    When I auto-assign "Reset Assigned Amounts"
    And I auto-assign "Spent Last Month"
    Then "Groceries" in "Bills" has "$120.00" assigned, "$0.00" activity and "$300.00" available
