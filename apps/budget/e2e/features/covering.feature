Feature: Covering overspending
  Spending more than a category has available makes it overspent. Its available badge offers to cover
  the overspending from another category, which moves the money across in the month and brings it back to zero.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I add the category "Fun" to "Bills"
    And I assign "100.00" to "Groceries"
    And I assign "200.00" to "Fun"

  Scenario: Covering an overspent category from another one
    When I record "Corner Store" spending "130.00" in "Groceries" with the memo "" on "Chequing"
    Then "Groceries" in "Bills" has "$100.00" assigned, "-$130.00" activity and "-$30.00" available
    And "Groceries" is overspent
    When I cover "Groceries" from "Fun"
    Then "Groceries" in "Bills" has "$130.00" assigned, "-$130.00" activity and "$0.00" available
    And "Fun" in "Bills" has "$170.00" assigned, "$0.00" activity and "$170.00" available
    And Ready to Assign is "$700.00"
    And the server stores the phone's "v1.MoneyMoved"
    When I reload the page
    Then "Groceries" in "Bills" has "$130.00" assigned, "-$130.00" activity and "$0.00" available
