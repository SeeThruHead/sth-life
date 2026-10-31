Feature: Moving money between categories
  Money already assigned can be moved from a category that has it to another category, or back to
  Ready to Assign, from the category's available amount.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I add the category "Fun" to "Bills"
    And I assign "100.00" to "Groceries"
    And I assign "200.00" to "Fun"

  Scenario: Moving money to another category, then back to Ready to Assign
    When I move "50.00" from "Fun" to "Groceries"
    Then "Fun" in "Bills" has "$150.00" assigned, "$0.00" activity and "$150.00" available
    And "Groceries" in "Bills" has "$150.00" assigned, "$0.00" activity and "$150.00" available
    And Ready to Assign is "$700.00"
    And the server stores the phone's "v1.MoneyMoved"
    When I move "25.00" from "Fun" to "Ready to Assign"
    Then "Fun" in "Bills" has "$125.00" assigned, "$0.00" activity and "$125.00" available
    And Ready to Assign is "$725.00"
