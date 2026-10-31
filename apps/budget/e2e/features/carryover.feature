Feature: Moving to the next month
  A new month starts from what the last one left. Money still available in a category carries in,
  a category that was overspent starts again at zero, and the overspending comes out of the new
  month's Ready to Assign.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I add the category "Fun" to "Bills"
    And I assign "100.00" to "Groceries"
    And I assign "200.00" to "Fun"
    And I record "Corner Store" spending "130.00" in "Groceries" with the memo "" on "Chequing"

  Scenario: Next month carries available money in and takes overspending from Ready to Assign
    When I go to the next month
    Then "Fun" in "Bills" has "$0.00" assigned, "$0.00" activity and "$200.00" available
    And "Groceries" in "Bills" has "$0.00" assigned, "$0.00" activity and "$0.00" available
    And Ready to Assign is "$670.00"
    When I reload the page
    And I go to the next month
    Then "Fun" in "Bills" has "$0.00" assigned, "$0.00" activity and "$200.00" available
    And Ready to Assign is "$670.00"
